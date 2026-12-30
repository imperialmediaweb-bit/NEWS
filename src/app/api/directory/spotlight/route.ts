import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSiteByDomain } from "@/config/sites";
import { catBySlug } from "@/lib/directory-categories";
import { isSpotlight } from "@/lib/directory";
import { bannedReason, ensurePaidTable, PRODUCTS, stripe } from "@/lib/paid";
import { readSite } from "@/lib/site-reader";
import { offerData, SPOT_TIERS, subjectOf, writeProfile, type SpotTier } from "@/lib/spotlight-offer";

/** The personal Spotlight offer. GET ?k= its data; POST draft = write the article, pay = Stripe Checkout. */
export const dynamic = "force-dynamic";
export const maxDuration = 90;
const siteOf = (req: NextRequest) => getSiteByDomain((req.headers.get("host") || "").split(":")[0].replace(/^www\./, ""));
const no = (error: string, status = 400) => NextResponse.json({ error }, { status });

const hits = new Map<string, number[]>();
function limited(key: string, max: number) {
  const now = Date.now(), a = (hits.get(key) || []).filter((t) => now - t < 3600_000);
  a.push(now); hits.set(key, a);
  if (hits.size > 5000) hits.clear();
  return a.length > max;
}

export async function GET(req: NextRequest) {
  const site = siteOf(req);
  if (!site) return no("Unknown site");
  const d = await offerData(site, req.nextUrl.searchParams.get("k") || "");
  return d ? NextResponse.json(d, { headers: { "Cache-Control": "private, no-store" } }) : no("This link doesn't work.", 404);
}

export async function POST(req: NextRequest) {
  const site = siteOf(req);
  if (!site) return no("Unknown site");
  const q = (await req.json().catch(() => ({}))) as Record<string, string>;
  const text = (k: string, n: number) => String(q[k] || "").replace(/\u0000/g, "").trim().slice(0, n);
  const s = await subjectOf(site.slug, text("k", 60));
  if (!s) return no("This link doesn't work any more. Open your page from our email.", 404);
  if (isSpotlight(s.b)) return no(`${s.f.name} already has Spotlight.`);
  const cat = catBySlug(s.f.category) || catBySlug(s.b.category)!;

  if (q.action === "draft") {
    if (limited(`d${s.b.id}`, 6)) return no("That's all the new versions for this hour. You can still edit the text yourself.", 429);
    const notes = text("notes", 2000);
    const page = s.f.website ? await readSite(s.f.website).catch(() => null) : null;
    if (notes.length + s.f.description.length < 30 && !page) return NextResponse.json({ error: "Tell us two or three things about your business first.", facts: true }, { status: 400 });
    const out = await writeProfile(site, { name: s.f.name, category: cat.name, city: s.f.city, address: s.f.address, phone: s.f.phone, website: s.f.website, hours: s.f.hours, description: s.f.description, notes, page: page?.text }).catch(() => null);
    if (!out?.article || out.article.length < 120) return no("The writing assistant is busy. Try again in a minute, or write it yourself.", 503);
    return NextResponse.json({ title: String(out.title || "").slice(0, 140), article: String(out.article).slice(0, 6000) });
  }

  if (q.action !== "pay") return no("Unknown action");
  const tier = SPOT_TIERS.find((t) => t === q.tier) as SpotTier | undefined;
  if (!tier) return no("Choose a plan.");
  if (q.agree !== "yes") return no("Please tick the box first.");
  const title = text("title", 140) || `${s.f.name}: a ${cat.one} in ${s.f.city}`, article = text("article", 6000);
  if (article.length < 120) return no("The article needs a few sentences.");
  const banned = bannedReason(s.f.name, s.f.description, article, s.f.website);
  if (banned) return no(`We can't list businesses related to ${banned}. Nothing was charged.`);
  if (!process.env.STRIPE_SECRET_KEY) return no("Payments are not set up yet.", 503);
  if (limited(`p${s.b.id}`, 12)) return no("Too many tries. Please wait an hour.", 429);
  await ensurePaidTable();
  let src: Record<string, unknown> = {};
  try { src = JSON.parse(s.src || "{}"); } catch { src = {}; }
  const p = PRODUCTS[tier], back = `https://${site.domain}/directory/spotlight?k=${encodeURIComponent(text("k", 60))}`;
  // every payment page has its own order: the webhook matches order and Stripe session, so a payment made in an older tab still counts
  const id = (await pool.query(
    `INSERT INTO paid_orders (site_slug, product, title, body, business, website, name, email, photo_url, cents, city, phone, business_id, source_info)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id`,
    [site.slug, tier, title, article, s.f.name, s.f.website || null, s.owner || s.f.name, s.email, s.f.photo_url || null, p.cents, s.f.city, s.f.phone || null, s.b.id, JSON.stringify({ offer: q.from === "signup" ? "after sign-up" : "offer page", ...src }).slice(0, 1800)])).rows[0].id as number;
  const session = await stripe<{ id: string; url: string }>("checkout/sessions", {
    mode: "payment", customer_email: s.email,
    "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][unit_amount]": String(p.cents),
    "line_items[0][price_data][product_data][name]": `${p.name}: ${s.f.name} on ${site.name}`.slice(0, 250),
    "metadata[order_id]": String(id), "metadata[site]": site.slug, ...(s.claimId ? { "metadata[claim_id]": String(s.claimId) } : {}),
    success_url: `https://${site.domain}/directory/join?paid=1&b=${encodeURIComponent(s.b.slug)}`, cancel_url: `${back}&cancelled=1`,
  }).catch((e) => { console.error("[spotlight-offer]", e); return null; });
  if (!session?.url) return no("The payment page didn't open. Nothing was charged. Please try again.", 502);
  await pool.query("UPDATE paid_orders SET stripe_session = $2 WHERE id = $1", [id, session.id]);
  return NextResponse.json({ url: session.url });
}
