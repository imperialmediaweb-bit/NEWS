import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSiteByDomain } from "@/config/sites";
import { getBusiness, dirSchema } from "@/lib/directory";
import { ensurePaidTable, PRODUCTS, stripe, bannedReason } from "@/lib/paid";
import { Resend } from "resend";
import { sendCustomer, customerEmail } from "@/lib/customer-email";
import { isExpressCode } from "@/lib/deal-express";
import { dealSig } from "@/lib/deal-sig";

/** A business posts a deal or coupon ($19, up to 30 days): saved, then Stripe Checkout; live on payment.
 *  Express codes are free for the confirmed owner (email confirm link, 14 days, one at a time). */
export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  if (!site) return NextResponse.json({ error: "Unknown site" }, { status: 400 });
  const b = (await req.json().catch(() => ({}))) as Record<string, string>;
  if (b.website) return NextResponse.json({ ok: true }); // honeypot
  const s = (k: string, n: number) => String(b[k] || "").trim().slice(0, n);
  const where = ["In store", "Online", "In store and online"].includes(s("where", 30)) ? s("where", 30) : "In store";
  const title = s("title", 90), details = `${where}.${s("details", 380) ? " " + s("details", 380) : ""}`, code = s("code", 30), name = s("name", 120), email = s("email", 200);
  const days = Math.min(30, Math.max(1, parseInt(s("days", 3), 10) || 14));
  if (title.length < 5) return NextResponse.json({ error: "Write the deal in a few words, e.g. “20% off oil changes”." }, { status: 400 });
  if (!name || !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) return NextResponse.json({ error: "Please give your name and a valid email." }, { status: 400 });
  if (s("consent", 5) !== "on") return NextResponse.json({ error: "Please confirm the box." }, { status: 400 });
  const biz = await getBusiness(site.slug, s("slug", 200));
  if (!biz) return NextResponse.json({ error: "Business not found." }, { status: 404 });
  const banned = bannedReason(title, details, biz.name);
  if (banned) return NextResponse.json({ error: `We can't publish deals related to ${banned}. Nothing was charged.` }, { status: 400 });
  await dirSchema();
  // Free Express coupon: our code (EXPRESS10/15/25 or the site-name code), confirmed owner only, 14 days, one at a time.
  if (isExpressCode(code, site.stateAbbr, site.name)) {
    const owner = (biz as { owner_email?: string | null }).owner_email;
    if (!owner) return NextResponse.json({ error: "Free Express coupons are for confirmed owners. Claim your listing first (free), then post it." }, { status: 400 });
    if (owner.toLowerCase() !== email.toLowerCase()) return NextResponse.json({ error: "Use the email on your listing: we send the confirmation link there." }, { status: 400 });
    const { rows: act } = await pool.query(`SELECT 1 FROM business_deals WHERE business_id = $1 AND order_id IS NULL AND status IN ('live','pending_confirm') AND expires_at >= current_date LIMIT 1`, [biz.id]);
    if (act.length) return NextResponse.json({ error: "You already have a free Express coupon running. Post a paid deal for a second offer or your own code." }, { status: 400 });
    const { rows: d } = await pool.query(`INSERT INTO business_deals (business_id, site_slug, title, details, code, expires_at, status) VALUES ($1,$2,$3,$4,$5, current_date + $6::int, 'pending_confirm') RETURNING id`, [biz.id, site.slug, title, details || null, code.toUpperCase(), Math.min(days, 14)]);
    const id = d[0].id as number;
    if (!process.env.RESEND_API_KEY) return NextResponse.json({ error: "Email is not set up yet." }, { status: 503 });
    const e = (x: string) => x.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);
    await sendCustomer(new Resend(process.env.RESEND_API_KEY), site.name, {
      to: owner, subject: `Confirm your ${site.name} coupon for ${biz.name}`,
      html: customerEmail({ site: site.name, domain: site.domain, accent: site.accent, title: "Confirm your free coupon",
        intro: `<p>You asked to post this coupon on ${e(site.name)}:</p><p style="font-size:18px"><b>${e(title)}</b> · code <b>${e(code.toUpperCase())}</b></p><p>Click to publish it. It runs ${Math.min(days, 14)} days, shows on your listing and the deals page, and comes with a printable coupon for your counter.</p>`,
        button: { label: "Publish my coupon ›", href: `https://${site.domain}/api/directory/deal-confirm?id=${id}&s=${dealSig(id)}` } }),
    }).catch(() => null);
    return NextResponse.json({ url: `/directory/deal?b=${biz.slug}&sent=1` });
  }
  // Complete package: one coupon with their own code is included; the email used to buy the package unlocks it, no charge
  const { rows: pack } = await pool.query(
    `SELECT o.id FROM paid_orders o WHERE o.business_id = $1 AND o.product = 'spotlight_bundle' AND o.status NOT IN ('awaiting_payment','cancelled','refunded')
        AND lower(o.email) = lower($2) AND NOT EXISTS (SELECT 1 FROM business_deals d WHERE d.order_id = o.id) ORDER BY o.id LIMIT 1`, [biz.id, email]
  ).catch(() => ({ rows: [] as { id: number }[] }));
  if (pack[0]) {
    await pool.query(`INSERT INTO business_deals (business_id, site_slug, title, details, code, expires_at, order_id, status) VALUES ($1,$2,$3,$4,$5, current_date + $6::int, $7, 'live')`,
      [biz.id, site.slug, title, details || null, code || null, days, pack[0].id]);
    return NextResponse.json({ url: `/directory/listing/${biz.slug}?deal=1` });
  }
  if (!process.env.STRIPE_SECRET_KEY) return NextResponse.json({ error: "Payments are not set up yet." }, { status: 503 });
  await ensurePaidTable();
  const p = PRODUCTS.deal;
  const { rows: o } = await pool.query(
    `INSERT INTO paid_orders (site_slug, product, title, body, business, website, name, email, cents, city, business_id) VALUES ($1,'deal',$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
    [site.slug, title, details || title, biz.name, biz.website, name, email, p.cents, biz.city, biz.id]
  );
  await pool.query(`INSERT INTO business_deals (business_id, site_slug, title, details, code, expires_at, order_id) VALUES ($1,$2,$3,$4,$5, current_date + $6::int, $7)`, [biz.id, site.slug, title, details || null, code || null, days, o[0].id]);
  const session = await stripe<{ id: string; url: string }>("checkout/sessions", {
    mode: "payment", customer_email: email,
    "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": "usd", "line_items[0][price_data][unit_amount]": String(p.cents),
    "line_items[0][price_data][product_data][name]": `Deal for ${biz.name} on ${site.name} (${days} days)`.slice(0, 250),
    "metadata[order_id]": String(o[0].id), "metadata[site]": site.slug,
    success_url: `https://${site.domain}/directory/listing/${biz.slug}?deal=1`, cancel_url: `https://${site.domain}/directory/deal?b=${biz.slug}&cancelled=1`,
  });
  await pool.query("UPDATE paid_orders SET stripe_session = $2 WHERE id = $1", [o[0].id, session.id]);
  return NextResponse.json({ url: session.url });
}
