import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSiteByDomain } from "@/config/sites";
import { getBusiness } from "@/lib/directory";
import { ensurePaidTable, PRODUCTS, stripe } from "@/lib/paid";
import { plaqueTier, TIER_LABEL } from "@/lib/plaque";
import { RC_YEAR } from "@/lib/readers-choice";

/** Buy a Readers' Choice award plaque ($49, print-ready + badge) or badge ($29): Stripe Checkout, unlocked on payment. */
export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  if (!site) return NextResponse.json({ error: "Unknown site" }, { status: 400 });
  const j = (await req.json().catch(() => ({}))) as Record<string, string>;
  if (j.website) return NextResponse.json({ ok: true }); // honeypot
  const product = j.product === "plaque_badge" ? "plaque_badge" : "plaque_print";
  const email = String(j.email || "").trim().slice(0, 200), name = String(j.name || "").trim().slice(0, 120);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Please enter a valid email for your receipt." }, { status: 400 });
  const biz = await getBusiness(site.slug, String(j.slug || ""));
  if (!biz) return NextResponse.json({ error: "Business not found." }, { status: 404 });
  const tier = await plaqueTier(site.slug, biz);
  if (!tier) return NextResponse.json({ error: "This business is not in a Readers' Choice contest." }, { status: 400 });
  if (!process.env.STRIPE_SECRET_KEY) return NextResponse.json({ error: "Payments are not set up yet." }, { status: 503 });
  await ensurePaidTable();
  const p = PRODUCTS[product];
  const title = `Readers' Choice ${RC_YEAR} ${TIER_LABEL[tier]}: ${biz.name}`;
  const { rows: o } = await pool.query(
    `INSERT INTO paid_orders (site_slug, product, title, body, business, website, name, email, cents, city, business_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
    [site.slug, product, title, title, biz.name, biz.website, name || null, email, p.cents, biz.city, biz.id]
  );
  const session = await stripe<{ id: string; url: string }>("checkout/sessions", {
    mode: "payment", customer_email: email,
    "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": "usd", "line_items[0][price_data][unit_amount]": String(p.cents),
    "line_items[0][price_data][product_data][name]": `${p.name} – ${biz.name}`.slice(0, 250),
    "metadata[order_id]": String(o[0].id), "metadata[site]": site.slug,
    success_url: `https://${site.domain}/directory/plaque/${biz.slug}?paid=1`, cancel_url: `https://${site.domain}/directory/plaque/${biz.slug}`,
  });
  await pool.query("UPDATE paid_orders SET stripe_session = $2 WHERE id = $1", [o[0].id, session.id]);
  return NextResponse.json({ url: session.url });
}
