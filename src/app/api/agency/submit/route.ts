import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import pool from "@/lib/db";
import { sites, getSiteByDomain } from "@/config/sites";
import { ensurePaidTable, bannedReason, isPremium, stripe } from "@/lib/paid";
import { r2Put, r2Ready, r2Url } from "@/lib/r2";
import { agencyFromLink, agencyPlan, ensureAgencyTable, GAMBLING_LINE, agencyNetworkOrder } from "@/lib/agency-plans";
import { NETWORK_CENTS } from "@/lib/upgrade-offer";
/** casino, betting or 18+ on all 49 papers: $299, as on media-chief.com */
const NETWORK_PREMIUM_CENTS = Number(process.env.PRICE_NETWORK_PREMIUM_CENTS || 29900);

/**
 * An agency sends one article from its private page: checked against its monthly count and the
 * banned list, saved as a paid press release (cents 0) on the paper it picked, and published by
 * the usual paid pipeline about 30 minutes later (the editor can still stop it in /admin/paid).
 */
export const dynamic = "force-dynamic";
const clean = (v: FormDataEntryValue | null, n: number) => String(v || "").replace(/[ \t]+/g, " ").trim().slice(0, n);

export async function POST(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const here = getSiteByDomain(host);
  const form = await req.formData();
  const a = clean(form.get("a"), 12), t = clean(form.get("t"), 40);
  const back = (q: string) => NextResponse.redirect(`https://${here?.domain || host}/agency-plans/submit?a=${encodeURIComponent(a)}&t=${encodeURIComponent(t)}&${q}`, 303);
  const ag = await agencyFromLink(a, t);
  if (!ag) return NextResponse.redirect(`https://${here?.domain || host}/agency-plans`, 303);
  const plan = agencyPlan(ag.plan);
  if (ag.status !== "active" || !plan) return back("error=inactive");
  // network plans (Bronze...Platinum): every article goes on all 49 papers, included in the plan
  const all50 = !!plan.network || form.get("scope") === "all50";

  const paper = sites[clean(form.get("paper"), 100)];
  const title = clean(form.get("title"), 160);
  let body = String(form.get("body") || "").replace(/\r/g, "").trim().slice(0, 12000);
  const client = clean(form.get("client"), 160);
  const website = clean(form.get("website"), 300);
  if (!paper) return back("error=paper");
  if (title.length < 8 || body.length < 80 || !client) return back("error=text");
  if (website && !/^https?:\/\//i.test(website)) return back("error=website");
  // each article of the plan is a different release: the same one again is refused (one article on
  // many papers is the All 50 States product)
  const { rows: same } = await pool.query(
    `SELECT 1 FROM paid_orders WHERE source_info = $1 AND status <> 'awaiting_payment' AND (lower(title) = lower($2) OR left(regexp_replace(lower(body), '\\s+', ' ', 'g'), 400) = left(regexp_replace(lower($3), '\\s+', ' ', 'g'), 400)) LIMIT 1`,
    [`agency:${ag.id}`, title, body]).catch(() => ({ rows: [] }));
  if (same.length) return back("error=same");
  const banned = bannedReason(title, body, client, website);
  if (banned) return back(`error=banned&what=${encodeURIComponent(banned)}`);
  // casino, betting and 18+: licensed operators only, the responsible-gambling line, and it counts as 2
  const premium = isPremium(title, body, client, website);
  if (premium && form.get("licensed") !== "on") return back("error=license");
  // the responsible-gambling line only on gambling articles (not on a nightclub or an 18+ show)
  if (premium && /\b(casinos?|sportsbooks?|betting|poker|slot machines?|gaming|bingo)\b/i.test(`${title} ${body}`) && !body.includes("1-800-GAMBLER")) body = `${body}\n\n${GAMBLING_LINE}`;
  const units = premium ? 2 : 1, product = plan.sponsored ? "sponsored" : "press_release";
  if ((plan.network || !all50) && ag.used + units > plan.quota) return back(premium ? "error=quota2" : "error=quota");

  let photoUrl: string | null = null;
  const photo = form.get("photo");
  if (photo && typeof photo !== "string" && photo.size > 0) {
    if (photo.size > 8 * 1024 * 1024 || !/^image\/(jpeg|png|webp)$/i.test(photo.type)) return back("error=photo");
    if (r2Ready()) {
      const key = `paid/${paper.slug}/${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${photo.type.split("/")[1].replace("jpeg", "jpg")}`;
      await r2Put(key, new Uint8Array(await photo.arrayBuffer()), photo.type);
      photoUrl = r2Url(key);
    }
  }

  await ensurePaidTable();
  await ensureAgencyTable();
  if (plan.network) {
    const { rows } = await pool.query(
      `INSERT INTO paid_orders (site_slug, product, title, body, business, website, name, email, photo_url, cents, units, status, paid_at, auto_publish_at, report_at, source_info)
       VALUES ($1,'press_release',$2,$3,$4,$5,$6,$7,$8,0,$9,'paid',now(),now() + interval '30 minutes',now() + interval '24 hours',$10) RETURNING id`,
      [paper.slug, title, body, client, website || null, ag.agency, ag.email, photoUrl, units, `agency:${ag.id}:all50`]);
    await agencyNetworkOrder(rows[0].id as number);
    return back(`sent=${encodeURIComponent("all 49 papers")}`);
  }
  if (all50) {
    // one article on all 50 papers: paid apart ($149, double for casino/18+), not counted in the plan
    const cents = premium ? NETWORK_PREMIUM_CENTS : NETWORK_CENTS;
    const { rows } = await pool.query(
      `INSERT INTO paid_orders (site_slug, product, title, body, business, website, name, email, photo_url, cents, units, source_info)
       VALUES ($1,'${product}',$2,$3,$4,$5,$6,$7,$8,$9,0,$10) RETURNING id`,
      [paper.slug, title, body, client, website || null, ag.agency, ag.email, photoUrl, cents, `agency:${ag.id}:all50`]);
    const id = rows[0].id as number;
    const panel = `https://${here?.domain || paper.domain}/agency-plans/submit?a=${ag.id}&t=${encodeURIComponent(t)}`;
    const session = await stripe<{ id: string; url: string }>("checkout/sessions", {
      mode: "payment", customer_email: ag.email,
      "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": "usd",
      "line_items[0][price_data][unit_amount]": String(cents),
      "line_items[0][price_data][product_data][name]": `All 49 states${premium ? " (casino, gaming or 18+)" : ""}: ${title}`.slice(0, 200),
      "metadata[order_id]": String(id), "metadata[site]": paper.slug, "metadata[agency_all50]": "1",
      success_url: `${panel}&sent=${encodeURIComponent("all 49 papers")}`, cancel_url: `${panel}&error=cancelled`,
    }).catch(() => null);
    if (!session?.url) return back("error=pay");
    await pool.query("UPDATE paid_orders SET stripe_session = $2 WHERE id = $1", [id, session.id]);
    return NextResponse.redirect(session.url, 303);
  }
  await pool.query(
    `INSERT INTO paid_orders (site_slug, product, title, body, business, website, name, email, photo_url, cents, units, status, paid_at, auto_publish_at, report_at, source_info)
     VALUES ($1,'${product}',$2,$3,$4,$5,$6,$7,$8,0,$9,'paid',now(),now() + interval '30 minutes',now() + interval '24 hours',$10)`,
    [paper.slug, title, body, client, website || null, ag.agency, ag.email, photoUrl, units, `agency:${ag.id}`]
  );
  return back(`sent=${encodeURIComponent(paper.name)}`);
}
