import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSiteByDomain } from "@/config/sites";
import { getBusiness } from "@/lib/directory";
import { slugOf } from "@/lib/topic-page";
import { ensurePaidTable, stripe, bannedReason } from "@/lib/paid";
import { hasTown, siteOfState, townsOf } from "@/lib/extra-towns";
import { MAX_TOWNS, parseTown, townLine, townPrice } from "@/lib/town-packs";

/** Order a business's page in more towns: checks the list, sets the price here (never in the browser), then Stripe Checkout. */
export const dynamic = "force-dynamic";

const biggest = new Map<string, { at: number; towns: string[] }>();
/** The state's biggest towns (most businesses on the map), for the buttons in the form. */
export async function GET(req: NextRequest) {
  const site = siteOfState(String(req.nextUrl.searchParams.get("st") || "").toUpperCase());
  if (!site) return NextResponse.json({ towns: [] });
  let hit = biggest.get(site.slug);
  if (!hit || Date.now() - hit.at > 86400_000) {
    const { rows } = await pool.query<{ city: string }>(`SELECT mode() WITHIN GROUP (ORDER BY city) AS city FROM businesses WHERE site_slug = $1 AND status = 'active' AND source LIKE 'osm%' GROUP BY city_slug ORDER BY COUNT(*) DESC LIMIT 24`, [site.slug]);
    hit = { at: Date.now(), towns: rows.map((r) => parseTown(r.city, site.stateAbbr)?.town || "").filter(Boolean).slice(0, 18) };
    if (hit.towns.length) biggest.set(site.slug, hit);
  }
  return NextResponse.json({ towns: hit.towns });
}
export async function POST(req: NextRequest) {
  const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });
  const site = getSiteByDomain((req.headers.get("host") || "").split(":")[0].replace(/^www\./, ""));
  if (!site) return bad("Unknown site");
  const j = (await req.json().catch(() => ({}))) as { slug?: string; email?: string; towns?: string[]; serves?: boolean; company_url?: string };
  if (j.company_url) return NextResponse.json({ ok: true }); // honeypot
  const email = String(j.email || "").trim().slice(0, 200);
  const biz = await getBusiness(site.slug, String(j.slug || "")) as (Awaited<ReturnType<typeof getBusiness>> & { parent_id?: number | null }) | null;
  if (!biz || biz.status !== "active" || biz.parent_id) return bad("Your first page has to be live before you add towns.", 404);
  if (!Array.isArray(j.towns) || !j.towns.length) return bad("Add at least one town.");
  if (j.towns.length > MAX_TOWNS) return bad(`Up to ${MAX_TOWNS} towns in one order. Reply to any of our emails for more.`);
  if (!j.serves) return bad("Please confirm that you serve customers in these towns.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad("Please enter a valid email for your receipt.");
  const have = await townsOf(biz.id);
  const towns: string[] = [];
  for (const raw of j.towns) {
    const t = parseTown(String(raw).slice(0, 160));
    if (!t) return bad(`We can't read “${String(raw).slice(0, 40)}”. Write a town and its state, like Tampa, FL.`);
    const s = siteOfState(t.st);
    if (!s) return bad(`We don't have a newspaper in ${t.st} yet. Remove ${t.town} to continue.`);
    if (hasTown(have, s.slug, slugOf(t.town), t.address)) return bad(`${biz.name} already has a page in ${t.town}, ${t.st}${t.address ? " at this address" : ". For a second location there, add its street address"}. Remove it to continue.`);
    const line = townLine(t);
    if (!towns.some((x) => x.toLowerCase() === line.toLowerCase())) towns.push(line);
  }
  const banned = bannedReason(biz.name, biz.description || "", biz.website || "");
  if (banned) return bad(`We can't list businesses related to ${banned}. Nothing was charged.`);
  if (!process.env.STRIPE_SECRET_KEY) return bad("Payments are not set up yet.", 503);
  await ensurePaidTable();
  const { cents } = townPrice(towns.length);
  const title = `${biz.name}: ${towns.length} more ${towns.length === 1 ? "town" : "towns"}`;
  const { rows: o } = await pool.query(
    `INSERT INTO paid_orders (site_slug, product, title, body, business, website, name, email, cents, city, business_id) VALUES ($1,'extra_towns',$2,$3,$4,$5,$4,$6,$7,$8,$9) RETURNING id`,
    [site.slug, title, towns.join("\n"), biz.name, biz.website, email, cents, biz.city, biz.id]);
  const back = `https://${site.domain}/directory/towns?b=${biz.slug}`;
  const session = await stripe<{ id: string; url: string }>("checkout/sessions", {
    mode: "payment", customer_email: email,
    "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": "usd", "line_items[0][price_data][unit_amount]": String(cents),
    "line_items[0][price_data][product_data][name]": `${title}, 12 months`.slice(0, 250),
    "line_items[0][price_data][product_data][description]": towns.join("; ").slice(0, 450),
    "metadata[order_id]": String(o[0].id), "metadata[site]": site.slug,
    success_url: `${back}&paid=1`, cancel_url: `${back}&towns=${encodeURIComponent(towns.join("|"))}`,
  }).catch((e) => { console.error("[towns] checkout:", (e as Error).message); return null; });
  if (!session?.url) {
    await pool.query("UPDATE paid_orders SET status = 'cancelled' WHERE id = $1", [o[0].id]);
    return bad("The payment page didn't open. Nothing was charged. Please try again.", 502);
  }
  await pool.query("UPDATE paid_orders SET stripe_session = $2 WHERE id = $1", [o[0].id, session.id]);
  return NextResponse.json({ url: session.url });
}
