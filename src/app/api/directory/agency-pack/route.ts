import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSiteByDomain } from "@/config/sites";
import { ensurePaidTable, stripe } from "@/lib/paid";
import { packLink, SPOT_PACKS } from "@/lib/spotlight-packs";

/** Buy a pack of Business Spotlight places: the price is set here, then Stripe Checkout. */
export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });
  const site = getSiteByDomain((req.headers.get("host") || "").split(":")[0].replace(/^www\./, ""));
  if (!site) return bad("Unknown site");
  const j = (await req.json().catch(() => ({}))) as { n?: number; name?: string; email?: string; company_url?: string };
  if (j.company_url) return NextResponse.json({ ok: true }); // honeypot
  const p = SPOT_PACKS.find((x) => x.n === Number(j.n)), name = String(j.name || "").trim().slice(0, 120), email = String(j.email || "").trim().slice(0, 200);
  if (!p) return bad("Choose 5 or 10 places.");
  if (!name) return bad("Please write your agency's name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad("Please enter a valid email. We send your private link there.");
  if (!process.env.STRIPE_SECRET_KEY) return bad("Payments are not set up yet.", 503);
  await ensurePaidTable();
  const title = `${p.n} Business Spotlight places`;
  const { rows } = await pool.query(`INSERT INTO paid_orders (site_slug, product, title, body, business, name, email, cents) VALUES ($1,'spotlight_pack',$2,$2,$3,$3,$4,$5) RETURNING id`, [site.slug, title, name, email, p.cents]);
  const id = rows[0].id as number;
  const session = await stripe<{ id: string; url: string }>("checkout/sessions", {
    mode: "payment", customer_email: email,
    "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": "usd", "line_items[0][price_data][unit_amount]": String(p.cents),
    "line_items[0][price_data][product_data][name]": `${title}, used within 12 months`,
    "metadata[order_id]": String(id), "metadata[site]": site.slug,
    success_url: packLink(site.domain, id), cancel_url: `https://${site.domain}/directory/agencies`,
  }).catch((e) => { console.error("[agency-pack] checkout:", (e as Error).message); return null; });
  if (!session?.url) {
    await pool.query("UPDATE paid_orders SET status = 'cancelled' WHERE id = $1", [id]);
    return bad("The payment page didn't open. Nothing was charged. Please try again.", 502);
  }
  await pool.query("UPDATE paid_orders SET stripe_session = $2 WHERE id = $1", [id, session.id]);
  return NextResponse.json({ url: session.url });
}
