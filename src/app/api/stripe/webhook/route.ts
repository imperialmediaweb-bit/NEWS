import { usdYear } from "@/lib/yearly";
import { activateLaunchPack } from "@/lib/launch-pack";
import { sendCustomer } from "@/lib/customer-email";
import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { sites } from "@/config/sites";
import { ensurePaidTable, stripe, verifyStripe, PRODUCTS, type Product } from "@/lib/paid";
import { Resend } from "resend";
import { activateSpotlight } from "@/lib/spotlight-activate";
import { agencyPlan, ensureAgencyTable, agencyLink, agencyNetworkOrder } from "@/lib/agency-plans";

/** Stripe webhook: checkout.session.completed marks the order paid and tells the newsroom. */
export const dynamic = "force-dynamic";

const ADMIN_TO = () => process.env.SUBMISSIONS_EMAIL || "ainewss2023@gmail.com";
const esc = (v: unknown) => String(v ?? "").replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);

/** Short plain emails for subscription events; never throw. */
async function notify(to: string, subject: string, html: string) {
  if (!process.env.RESEND_API_KEY || !to) return;
  await new Resend(process.env.RESEND_API_KEY).emails.send({ from: "Express Business <contact@alabama-express.com>", to, subject: subject.slice(0, 180), html }).catch(() => null);
}

/** The business behind a website subscription, for the notifications. */
async function siteBySub(sub: string) {
  const { rows } = await pool.query(
    `SELECT s.business_id, s.level, s.plan, s.slug AS web_slug, b.name, b.city, b.site_slug, b.owner_email
       FROM business_sites s JOIN businesses b ON b.id = s.business_id WHERE s.stripe_subscription = $1`, [sub]).catch(() => ({ rows: [] }));
  return rows[0] as { business_id: number; level: string; plan: string; web_slug: string; name: string; city: string; site_slug: string; owner_email: string | null } | undefined;
}

/** Premium keeps the business first in its city list while paid (a few days of grace past each period). */
async function extendPremium(businessId: number, plan: string) {
  await pool.query(`UPDATE businesses SET tier = 'premium', tier_until = now() + ($2)::interval, updated_at = now() WHERE id = $1 AND tier IN ('free', 'premium')`,
    [businessId, plan === "year" ? "1 year 7 days" : "1 month 7 days"]).catch(() => null);
}

export async function POST(req: NextRequest) {
  const raw = await req.text();
  const secret = process.env.STRIPE_NEWS_WEBHOOK_SECRET;
  if (!secret || !verifyStripe(raw, req.headers.get("stripe-signature") || "", secret)) return NextResponse.json({ error: "bad signature" }, { status: 400 });
  const event = JSON.parse(raw) as { type: string; data: { object: { id: string; payment_status?: string; subscription?: string | null; metadata?: Record<string, string>; customer_email?: string | null; customer_details?: { email?: string | null } | null; amount_total?: number | null } } };
  await ensurePaidTable();
  // a directory listing's subscription ended (cancelled or unpaid): take it off the site
  if (event.type === "customer.subscription.deleted" && event.data.object.metadata?.kind === "agency_plan") {
    const m = event.data.object.metadata;
    await ensureAgencyTable().catch(() => null);
    await pool.query(`UPDATE agency_subs SET status = 'canceled' WHERE stripe_subscription = $1`, [event.data.object.id]).catch(() => null);
    await notify(ADMIN_TO(), `[Agency plan] Canceled: ${m.agency || ""} (${agencyPlan(m.plan)?.name || m.plan})`, `<p>The ${esc(agencyPlan(m.plan)?.name || m.plan)} plan of <b>${esc(m.agency)}</b> ended.</p>`);
    return NextResponse.json({ ok: true });
  }
  if (event.type === "customer.subscription.deleted") {
    await pool.query("UPDATE businesses SET pro_status = 'canceled' WHERE pro_sub = $1", [event.data.object.id]).catch(() => null);
    await pool.query("UPDATE businesses SET ai_status = 'canceled' WHERE ai_sub = $1", [event.data.object.id]).catch(() => null);
    await pool.query("UPDATE paid_orders SET status = 'ended' WHERE stripe_subscription = $1 AND product IN ('listing','guide_sponsor','guide_casino','guide_stop') AND status <> 'refunded'", [event.data.object.id]);
    await pool.query("UPDATE business_sites SET status = 'canceled' WHERE stripe_subscription = $1", [event.data.object.id]).catch(() => null);
    const b = await siteBySub(event.data.object.id);
    if (b) await notify(ADMIN_TO(), `[Website] Canceled: ${b.name} (${b.city})`, `<p>The ${esc(b.level)} subscription of <b>${esc(b.name)}</b>, ${esc(b.city)} (${esc(sites[b.site_slug]?.name)}) ended. The website is offline.</p>`);
    return NextResponse.json({ ok: true });
  }
  // a failed renewal pauses the Business Website until it is paid
  if (event.type === "invoice.payment_failed") {
    const inv = event.data.object as unknown as { subscription?: string; hosted_invoice_url?: string; customer_email?: string; amount_due?: number };
    const sub = inv.subscription;
    if (sub) await pool.query("UPDATE business_sites SET status = 'past_due' WHERE stripe_subscription = $1", [sub]).catch(() => null);
    if (sub) await pool.query("UPDATE businesses SET pro_status = 'past_due' WHERE pro_sub = $1", [sub]).catch(() => null);
    if (sub) await pool.query("UPDATE paid_orders SET status = 'past_due' WHERE stripe_subscription = $1 AND ((product IN ('guide_sponsor','guide_stop') AND status = 'paid') OR (product = 'guide_casino' AND status = 'published'))", [sub]).catch(() => null);
    if (sub) await pool.query("UPDATE businesses SET ai_status = 'past_due' WHERE ai_sub = $1", [sub]).catch(() => null);
    // an agency plan whose renewal failed is paused until it is paid (no new articles meanwhile)
    if (sub) {
      const { rows: ag } = await pool.query("UPDATE agency_subs SET status = 'past_due' WHERE stripe_subscription = $1 AND status = 'active' RETURNING agency, plan", [sub]).catch(() => ({ rows: [] }));
      if (ag[0]) await notify(ADMIN_TO(), `[Agency plan] Payment failed: ${ag[0].agency}`, `<p>The monthly payment of <b>${esc(ag[0].agency)}</b> (${esc(agencyPlan(ag[0].plan)?.name || ag[0].plan)}) failed. The plan is paused until Stripe collects it; Stripe emails the customer and retries by itself.</p>`);
    }
    const b = sub ? await siteBySub(sub) : undefined;
    if (b) {
      const site = sites[b.site_slug];
      await notify(ADMIN_TO(), `[Website] Payment failed: ${b.name} (${b.city})`, `<p>A payment of $${((inv.amount_due || 0) / 100).toFixed(2)} for <b>${esc(b.name)}</b> (${esc(site?.name)}) failed. The website is paused until it is paid. The owner was emailed a link to update the card.</p>`);
      const to = inv.customer_email || b.owner_email || "";
      if (inv.hosted_invoice_url) await notify(to, `Your ${site?.name || "website"} payment didn't go through`,
        `<p>Hello,</p><p>We couldn't charge your card for the website of <b>${esc(b.name)}</b>, so it is paused for now.</p><p><a href="${esc(inv.hosted_invoice_url)}" style="display:inline-block;background:#111;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Update your card and pay</a></p><p>As soon as the payment goes through, your website is back online, with nothing lost.</p><p>${esc(site?.name)}</p>`);
    }
    return NextResponse.json({ ok: true });
  }
  if (event.type === "invoice.paid") {
    const sub = (event.data.object as unknown as { subscription?: string }).subscription;
    if (sub) await pool.query("UPDATE business_sites SET status = 'active' WHERE stripe_subscription = $1 AND status IN ('past_due', 'active')", [sub]).catch(() => null);
    if (sub) await pool.query("UPDATE businesses SET pro_status = 'active' WHERE pro_sub = $1 AND pro_status = 'past_due'", [sub]).catch(() => null);
    if (sub) await pool.query("UPDATE paid_orders SET status = CASE product WHEN 'guide_casino' THEN 'published' ELSE 'paid' END WHERE stripe_subscription = $1 AND product IN ('guide_sponsor','guide_casino','guide_stop') AND status = 'past_due'", [sub]).catch(() => null);
    if (sub) await pool.query("UPDATE businesses SET ai_status = 'active' WHERE ai_sub = $1 AND ai_status = 'past_due'", [sub]).catch(() => null);
    if (sub) await pool.query("UPDATE agency_subs SET status = 'active' WHERE stripe_subscription = $1 AND status = 'past_due'", [sub]).catch(() => null);
    const b = sub ? await siteBySub(sub) : undefined;
    if (b?.level === "premium") await extendPremium(b.business_id, b.plan);
    return NextResponse.json({ ok: true });
  }
  // paid for a year at once: 12 months, then it ends. If Stripe doesn't take it, answer with an error so Stripe sends the event again
  const byYear = event.type === "checkout.session.completed" && event.data.object.metadata?.term === "year";
  if (byYear && event.data.object.subscription) {
    try { await stripe(`subscriptions/${event.data.object.subscription}`, { cancel_at_period_end: "true" }); }
    catch (e) { console.error("[yearly] could not stop the renewal:", (e as Error).message); return NextResponse.json({ error: "try again" }, { status: 500 }); }
  }
  // PR agency monthly plan started: tell the newsroom, and the agency how to send releases
  if (event.type === "checkout.session.completed" && (event.data.object.metadata?.kind === "agency_plan" || event.data.object.metadata?.kind === "agency_pack")) {
    const o = event.data.object, m = o.metadata!;
    // only once the money is in (a bank payment still pending gives nothing yet)
    if (o.payment_status && o.payment_status !== "paid" && o.payment_status !== "no_payment_required") return NextResponse.json({ ok: true });
    const plan = agencyPlan(m.plan), site = sites[m.site] || Object.values(sites)[0];
    const email = o.customer_details?.email || o.customer_email || "";
    await ensureAgencyTable().catch(() => null);
    const { rows: sub } = await pool.query<{ id: number }>(
      `INSERT INTO agency_subs (email, agency, plan, site_slug, stripe_subscription, expires_at, term) VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (stripe_subscription) DO UPDATE SET status = 'active' RETURNING id`,
      [email, m.agency || "Agency", m.plan, site.slug, o.subscription || `session:${o.id}`, plan?.pack ? new Date(Date.now() + 365 * 864e5).toISOString() : null, byYear ? "year" : null]).catch(() => ({ rows: [] as { id: number }[] }));
    const link = sub[0] ? agencyLink(site.domain, sub[0].id) : "";
    await notify(ADMIN_TO(), `[PAID] ${plan?.pack ? (plan.sponsored ? "Article pack" : "Release pack") : "Agency plan"}: ${m.agency} – ${plan?.name || m.plan}`, `<p><b>${esc(m.agency)}</b> (${esc(email)}) started <b>${esc(plan?.name || m.plan)}</b>, $${((o.amount_total || plan?.cents || 0) / 100).toFixed(0)}${plan?.pack ? " one-time, 12 months to use" : byYear ? " for a year" : "/month"}, from ${esc(site.name)}.</p><p>They send releases from their own page; each goes live by itself in about 30 minutes, like a paid release (you can still stop it in /admin/paid).</p><p>${link ? `Their account, if they lose the email: <a href="${link}">${link}</a>` : "<b>Their account could not be created automatically. Create it by hand (admin/agency) and send them the link.</b>"}</p>`);
    if (process.env.RESEND_API_KEY && email && plan) await sendCustomer(new Resend(process.env.RESEND_API_KEY), site.name, {
      to: email, replyTo: ADMIN_TO(),
      subject: plan.pack ? `${site.name}: your ${plan.name} are ready` : `${site.name}: your ${plan.name} plan is active`,
      html: `<p>Hello ${esc(m.agency)},</p><p>${plan.pack ? `Thank you, your <b>${esc(plan.name)}</b> are ready: use them whenever you like within 12 months, on any of our 49 state news sites.` : `Thank you, your <b>${esc(plan.name)}</b> plan is active: ${plan.quota} article${plan.quota > 1 ? "s" : ""} a month${plan.network ? ", each on all 49 newspapers" : ""}, ${byYear ? "paid for 12 months" : `$${(plan.cents / 100).toFixed(0)} a month`}.`}</p><p><b>To publish an article</b>, open your account, choose the newspaper from the list of 50, paste the text and send it. It goes live within about 30 minutes, and you get the link by email, with a certificate of publication and a delivery report.</p><p style="margin:22px 0"><a href="${link}" style="display:inline-block;background:#111;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">${plan.pack ? "Open my account" : "Open my agency page"}</a></p><p>Keep this email: the button is your private link. The page also shows how many articles you have left.</p>${plan.pack ? "" : byYear ? "<p>You paid for 12 months. The plan ends then; it does not renew.</p>" : "<p>The plan renews monthly; to cancel, just reply to this email.</p>"}<p>${esc(site.name)}</p>`,
    }).catch(() => null);
    return NextResponse.json({ ok: true });
  }
  // Verified Pro started: the mark and the profile show from now on
  if (event.type === "checkout.session.completed" && event.data.object.metadata?.kind === "verified_pro") {
    const m = event.data.object.metadata;
    const { proSchema } = await import("@/lib/verified-pro");
    await proSchema();
    const { rows: vb } = await pool.query("UPDATE businesses SET pro_status = 'active', pro_sub = $2, updated_at = now() WHERE id = $1 RETURNING name, city, site_slug", [Number(m.business_id), event.data.object.subscription || null]).catch(() => ({ rows: [] }));
    if (vb[0]) await notify(ADMIN_TO(), `[PAID] Verified Pro: ${vb[0].name} (${vb[0].city})`, `<p><b>${esc(vb[0].name)}</b>, ${esc(vb[0].city)} (${esc(sites[vb[0].site_slug]?.name)}) started Verified Pro, ${byYear ? usdYear(900) + " for a year" : "$9/month"}.</p>`);
    return NextResponse.json({ ok: true });
  }
  // AI Photo Pack paid: paint the background (one OpenAI image) and email the owner
  if (event.type === "checkout.session.completed" && event.data.object.metadata?.kind === "photo_pack" && event.data.object.payment_status === "paid") {
    const m = event.data.object.metadata;
    const { packSchema, makePack } = await import("@/lib/photo-pack");
    await packSchema();
    const ins = await pool.query(`INSERT INTO photo_packs (business_id, site_slug, paid_session) VALUES ($1, $2, $3) ON CONFLICT (business_id) DO UPDATE SET status = 'pending', paid_session = EXCLUDED.paid_session WHERE photo_packs.status = 'failed' RETURNING business_id`, [Number(m.business_id), m.site, event.data.object.id]).catch(() => ({ rows: [] }));
    if (ins.rows[0]) void makePack(Number(m.business_id)).catch((e) => console.error("[photo-pack]", e));
    const { rows: pb } = await pool.query("SELECT name, city FROM businesses WHERE id = $1", [Number(m.business_id)]).catch(() => ({ rows: [] }));
    if (pb[0]) await notify(ADMIN_TO(), `[PAID] AI Photo Pack: ${pb[0].name} (${pb[0].city})`, `<p><b>${esc(pb[0].name)}</b>, ${esc(pb[0].city)} (${esc(sites[m.site]?.name)}) bought the AI Photo Pack, $${((event.data.object.amount_total || 1900) / 100).toFixed(0)}.</p>`);
    return NextResponse.json({ ok: true });
  }
  // Verified Pro + AI Assistant together: one subscription switches both on (and off: both columns hold the same id)
  if (event.type === "checkout.session.completed" && event.data.object.metadata?.kind === "pro_ai_bundle") {
    const m = event.data.object.metadata;
    const [{ aiSchema }, { proSchema }] = await Promise.all([import("@/lib/ai-assistant"), import("@/lib/verified-pro")]);
    await Promise.all([aiSchema(), proSchema()]);
    const sub = event.data.object.subscription || null;
    const { rows: ab } = await pool.query("UPDATE businesses SET ai_status = 'active', ai_sub = $2, pro_status = 'active', pro_sub = $2, updated_at = now() WHERE id = $1 RETURNING name, city, site_slug", [Number(m.business_id), sub]).catch(() => ({ rows: [] }));
    if (ab[0]) await notify(ADMIN_TO(), `[PAID] Pro + AI Assistant: ${ab[0].name} (${ab[0].city})`, `<p><b>${esc(ab[0].name)}</b>, ${esc(ab[0].city)} (${esc(sites[ab[0].site_slug]?.name)}) took Verified Pro + AI Assistant, ${byYear ? usdYear(1500) + " for a year" : "$15/month"}.</p>`);
    return NextResponse.json({ ok: true });
  }
  // AI Assistant switched on
  if (event.type === "checkout.session.completed" && event.data.object.metadata?.kind === "ai_assistant") {
    const m = event.data.object.metadata;
    const { aiSchema } = await import("@/lib/ai-assistant");
    await aiSchema();
    const { rows: ab } = await pool.query("UPDATE businesses SET ai_status = 'active', ai_sub = $2, updated_at = now() WHERE id = $1 RETURNING name, city, site_slug", [Number(m.business_id), event.data.object.subscription || null]).catch(() => ({ rows: [] }));
    if (ab[0]) await notify(ADMIN_TO(), `[PAID] AI Assistant: ${ab[0].name} (${ab[0].city})`, `<p><b>${esc(ab[0].name)}</b>, ${esc(ab[0].city)} (${esc(sites[ab[0].site_slug]?.name)}) switched on the AI Assistant, ${byYear ? usdYear(900) + " for a year" : "$9/month"}.</p>`);
    return NextResponse.json({ ok: true });
  }
  // Business Website subscription started
  if (event.type === "checkout.session.completed" && event.data.object.metadata?.kind === "business_site") {
    const m = event.data.object.metadata;
    const level = m.level === "premium" ? "premium" : "standard", plan = m.plan || "month";
    await pool.query("UPDATE business_sites SET status = 'active', plan = $2, stripe_subscription = $3, level = $4, updated_at = now() WHERE business_id = $1",
      [Number(m.business_id), plan, event.data.object.subscription || null, level]).catch(() => null);
    if (level === "premium") await extendPremium(Number(m.business_id), plan);
    const b = event.data.object.subscription ? await siteBySub(event.data.object.subscription) : undefined;
    if (b) await notify(ADMIN_TO(), `[Website] New ${level}: ${b.name} (${b.city})`, `<p><b>${esc(b.name)}</b>, ${esc(b.city)} bought <b>${esc(level)}</b> (${esc(plan === "year" ? "yearly" : "monthly")}) on ${esc(sites[b.site_slug]?.name)}.</p><p><a href="https://${esc(sites[b.site_slug]?.domain)}/b/${esc(b.web_slug)}">See the website</a></p>`);
    return NextResponse.json({ ok: true });
  }
  // nationwide upgrade of a single-paper release or story
  if (event.type === "checkout.session.completed" && event.data.object.metadata?.kind === "network_upgrade" && event.data.object.payment_status === "paid") {
    const { fulfilUpgrade } = await import("@/lib/upgrade-offer");
    const orderId = await fulfilUpgrade(Number(event.data.object.metadata.paid_order_id)).catch(() => null);
    if (process.env.RESEND_API_KEY) await new Resend(process.env.RESEND_API_KEY).emails.send({ from: "Express Network <contact@alabama-express.com>", to: process.env.SUBMISSIONS_EMAIL || "ainewss2023@gmail.com", subject: `[PAID] Nationwide upgrade of paid order #${event.data.object.metadata.paid_order_id}`, html: `<p>A customer upgraded to the whole network. Network order #${orderId} was created and is publishing automatically.</p>` }).catch(() => null);
    return NextResponse.json({ ok: true });
  }
  // an online store paid for its second coupon or a later one: now an editor checks it (a "no" means a refund, by hand)
  if (event.type === "checkout.session.completed" && event.data.object.metadata?.kind === "store_coupon" && event.data.object.payment_status === "paid") {
    const { autoCheck, squadSchema } = await import("@/lib/squad");
    await squadSchema();
    const { rows: sc } = await pool.query("UPDATE squad_coupons SET status = 'review', paid_at = now() WHERE id = $1 AND stripe_session = $2 AND status = 'unconfirmed' RETURNING *", [Number(event.data.object.metadata.coupon_id), event.data.object.id]);
    if (sc[0]) {
      await pool.query("UPDATE squad_coupons SET checks = $2 WHERE id = $1", [sc[0].id, JSON.stringify(await autoCheck(sc[0]).catch(() => null))]);
      await notify(ADMIN_TO(), `[PAID] Store coupon: ${sc[0].store}`, `<p><b>${esc(sc[0].store)}</b> (${esc(sc[0].email)}) paid for a coupon: ${esc(sc[0].title)}.</p><p><b>Not live yet.</b> Check it in /admin/coupons. If you decline it, refund the payment in Stripe.</p>`);
    }
    return NextResponse.json({ ok: true });
  }
  // a business paid for a customer's contact (quote request)
  if (event.type === "checkout.session.completed" && event.data.object.metadata?.kind === "lead_unlock" && event.data.object.payment_status === "paid") {
    const { unlockLead } = await import("@/lib/quotes");
    await unlockLead(Number(event.data.object.metadata.quote_id), Number(event.data.object.metadata.business_id)).catch(() => null);
    return NextResponse.json({ ok: true });
  }
  if (event.type !== "checkout.session.completed" || event.data.object.payment_status !== "paid") return NextResponse.json({ ok: true });
  const id = Number(event.data.object.metadata?.order_id);
  const { rows } = await pool.query(
    "UPDATE paid_orders SET status = 'paid', paid_at = now(), stripe_subscription = COALESCE($3, stripe_subscription) WHERE id = $1 AND stripe_session = $2 AND status = 'awaiting_payment' RETURNING *",
    [id, event.data.object.id, event.data.object.subscription || null]
  );
  const o = rows[0];
  // an agency's article on all 50 papers: the other 49 get it through a network order
  if (o && event.data.object.metadata?.agency_all50 === "1") await agencyNetworkOrder(o.id).catch((e) => console.error("[agency-all50]", e));
  // launch pack: the company's guide listing goes to the top for 12 months right away
  if (o && o.product === "press_release" && o.addon_spotlight) await activateLaunchPack(o).catch((e) => console.error("[launch-pack]", e));
  // sponsored stories, featured stories, press releases and obituaries go live by themselves 30 minutes
  // after payment (checked against the banned list before payment; the editor can still decline)
  if (o && ["sponsored", "featured", "press_release", "obituary", "owner_interview", "grand_opening"].includes(o.product)) {
    await pool.query("UPDATE paid_orders SET auto_publish_at = now() + interval '30 minutes', report_at = now() + interval '24 hours' WHERE id = $1", [o.id]);
    if (process.env.RESEND_API_KEY && o.email) {
      const site = sites[o.site_slug];
      await sendCustomer(new Resend(process.env.RESEND_API_KEY), site?.name || "Express", {
        to: o.email, replyTo: process.env.SUBMISSIONS_EMAIL || "ainewss2023@gmail.com",
        subject: `${site?.name || "Express"}: thank you for your ${PRODUCTS[o.product as Product]?.name.toLowerCase() || "order"}`,
        html: `<p>Hello ${String(o.name || "").replace(/</g, "&lt;")},</p><p>We received your payment for <b>${String(o.title || "").replace(/</g, "&lt;")}</b>. It goes live on ${site?.name || "our site"} within about 30 minutes, and we'll email you the link as soon as it's published.</p><p>Need a change? Just reply to this email.</p><p>${site?.name || ""}</p>`,
      }).catch(() => null);
    }
  }
  // a paid news brief goes live within the hour (the editor can still decline it in /admin/paid)
  if (o && o.product === "news_brief") await pool.query("UPDATE paid_orders SET auto_publish_at = now() + interval '1 hour' WHERE id = $1", [o.id]);
  // Business Spotlight: the listing upgrades now, the profile article goes live in 24 hours unless declined
  if (o && (o.product === "spotlight" || o.product === "spotlight_home" || o.product === "spotlight_bundle") && o.business_id) {
    await activateSpotlight(o, Number(event.data.object.metadata?.claim_id));
  }
  // a pack of Spotlight places: the buyer gets the private link
  if (o && o.product === "spotlight_pack") await (await import("@/lib/spotlight-packs")).openPack(o).catch((e) => console.error("[spotlight-pack]", e));
  // more towns: live right after payment when every town is one we know; otherwise the order waits in /admin/paid
  let townsWait: string[] | null = null;
  if (o && o.product === "extra_towns") {
    const { unknownTowns, publishTownOrder } = await import("@/lib/extra-towns");
    townsWait = await unknownTowns(o.body).catch(() => ["all towns"]);
    if (!townsWait.length) await publishTownOrder(o).catch((e) => { console.error("[extra-towns]", e); townsWait = ["publishing failed"]; });
  }
  // a paid deal goes live at once (it was checked against the banned list before payment; the editor can still decline it)
  if (o && o.product === "deal") {
    await pool.query("UPDATE business_deals SET status = 'live' WHERE order_id = $1", [o.id]).catch(() => null);
    await pool.query("UPDATE paid_orders SET status = 'published', published_at = now() WHERE id = $1", [o.id]).catch(() => null);
  }
  if (o && process.env.RESEND_API_KEY) {
    const site = sites[o.site_slug];
    await new Resend(process.env.RESEND_API_KEY).emails
      .send({
        from: `${site?.name || "Express"} <contact@alabama-express.com>`,
        to: process.env.SUBMISSIONS_EMAIL || "ainewss2023@gmail.com",
        subject: `[PAID $${(o.cents / 100).toFixed(2)}${["listing", "guide_sponsor", "guide_casino", "guide_stop"].includes(o.product) ? (byYear ? " for a year" : "/month") : ""}] ${PRODUCTS[o.product as Product]?.name}: ${o.title}`.slice(0, 180),
        html: o.product === "spotlight" || o.product === "spotlight_home" || o.product === "spotlight_bundle"
          ? `<p>New Business Spotlight on ${site?.name}: <b>${o.business || o.title}</b> (${o.name} &lt;${o.email}&gt;).</p><p>The listing is upgraded now. The profile article <b>goes live automatically in 24 hours</b>. To stop it, open <a href="https://${site?.domain}/admin/paid">admin / paid</a> and press "Decline &amp; refund".</p>`
          : o.product === "spotlight_pack" ? `<p><b>${esc(o.business)}</b> (${esc(o.email)}) bought ${esc(o.title)}. They already have the link to add their clients. You get an email for each client added.</p>`
          : o.product === "extra_towns" ? `<p><b>${esc(o.business)}</b> (${esc(o.city)}) paid for more towns on ${site?.name}: ${esc(String(o.body).split("\n").join("; "))}. From ${esc(o.email)}.</p>${townsWait?.length ? `<p><b>Not live yet.</b> Please check: ${esc(townsWait.join("; "))}. Then <a href="https://florida-expres.com/admin/paid">Publish or Decline &amp; refund</a>.</p>` : `<p>The pages <b>are live</b>. To take them down and refund: <a href="https://florida-expres.com/admin/paid?status=published">paid orders</a>.</p>`}`
          : o.product.startsWith("guide_") ? `<p>New ad in the ${esc(o.city)} guide on ${site?.name}: <b>${esc(o.business)}</b>, “${esc(o.title)}”, <a href="${esc(o.website)}">${esc(o.website)}</a> (${esc(o.email)}).</p>${o.product === "guide_casino" ? `<p><b>It is NOT live.</b> It waits for you: open <a href="https://${site?.domain}/admin/paid">admin / paid</a> and press "Publish", or "Decline &amp; refund".</p>` : `<p>It is live now. To remove it, open <a href="https://${site?.domain}/admin/paid">admin / paid</a> and press "Decline &amp; refund".</p>`}`
          : `<p>New paid ${o.product} on ${site?.name} from ${o.name} &lt;${o.email}&gt;: <b>${String(o.title || "").replace(/</g, "&lt;")}</b>.</p><p>It <b>goes live automatically in 30 minutes</b> and the customer gets the link by email. To stop it, open <a href="https://${site?.domain}/admin/paid">admin / paid</a> and press "Decline &amp; refund".</p>`,
      })
      .catch(() => null);
  }
  return NextResponse.json({ ok: true });
}
