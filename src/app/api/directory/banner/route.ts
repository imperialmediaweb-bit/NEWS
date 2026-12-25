import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSiteByDomain } from "@/config/sites";
import { getBusiness } from "@/lib/directory";
import { ensurePaidTable, PRODUCTS, stripe, bannedReason } from "@/lib/paid";

/** Buy a directory banner: 3 days ($19) or 7 days ($39) in the business's town, then Stripe Checkout; it runs from payment. */
export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  if (!site) return NextResponse.json({ error: "Unknown site" }, { status: 400 });
  const j = (await req.json().catch(() => ({}))) as Record<string, string>;
  if (j.website) return NextResponse.json({ ok: true }); // honeypot
  const product = String(j.days) === "3" ? "dir_banner_3" : "dir_banner_7";
  const line = String(j.line || "").replace(/\s+/g, " ").trim().slice(0, 90);
  const email = String(j.email || "").trim().slice(0, 200);
  if (line.length < 8) return NextResponse.json({ error: "Write one short line for your banner, e.g. “Family dentist, new patients welcome”." }, { status: 400 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Please enter a valid email for your receipt." }, { status: 400 });
  const biz = await getBusiness(site.slug, String(j.slug || ""));
  if (!biz || biz.status !== "active") return NextResponse.json({ error: "Business not found." }, { status: 404 });
  const banned = bannedReason(line, "", biz.name);
  if (banned) return NextResponse.json({ error: `We can't run banners related to ${banned}. Nothing was charged.` }, { status: 400 });
  if (!process.env.STRIPE_SECRET_KEY) return NextResponse.json({ error: "Payments are not set up yet." }, { status: 503 });
  await ensurePaidTable();
  const p = PRODUCTS[product];
  const { rows: o } = await pool.query(
    `INSERT INTO paid_orders (site_slug, product, title, body, business, website, name, email, cents, city, business_id) VALUES ($1,$2,$3,$3,$4,$5,$4,$6,$7,$8,$9) RETURNING id`,
    [site.slug, product, line, biz.name, biz.website, email, p.cents, biz.city, biz.id]
  );
  const session = await stripe<{ id: string; url: string }>("checkout/sessions", {
    mode: "payment", customer_email: email,
    "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": "usd", "line_items[0][price_data][unit_amount]": String(p.cents),
    "line_items[0][price_data][product_data][name]": `${p.name} – ${biz.name} (${biz.city})`.slice(0, 250),
    "metadata[order_id]": String(o[0].id), "metadata[site]": site.slug,
    success_url: `https://${site.domain}/directory/banner?b=${biz.slug}&paid=1`, cancel_url: `https://${site.domain}/directory/banner?b=${biz.slug}`,
  });
  await pool.query("UPDATE paid_orders SET stripe_session = $2 WHERE id = $1", [o[0].id, session.id]);
  return NextResponse.json({ url: session.url });
}
