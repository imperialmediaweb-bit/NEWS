import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSiteByDomain } from "@/config/sites";
import { ownerBusinesses } from "@/lib/directory-owner";
import { stripe } from "@/lib/paid";
import { PACK_CENTS, packOf, packSchema } from "@/lib/photo-pack";

/**
 * AI Photo Pack.
 *   POST {token, business_id}: Stripe checkout ($19 one-time)
 *   GET ?b=<business_id>: the painted background, same-origin so the owner's browser can draw on it
 */
export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  if (!site) return NextResponse.json({ error: "Unknown site" }, { status: 400 });
  const body = (await req.json().catch(() => ({}))) as { token?: string; business_id?: number };
  const own = body.token ? await ownerBusinesses(String(body.token), site.slug) : null;
  const biz = own?.businesses.find((b: { id: number }) => b.id === Number(body.business_id));
  if (!own || !biz) return NextResponse.json({ error: "Your owner link has expired. Ask for a new one." }, { status: 401 });
  if (!process.env.STRIPE_SECRET_KEY) return NextResponse.json({ error: "Payments are not set up yet." }, { status: 503 });
  const p = await packOf(biz.id);
  if (p && p.status !== "failed") return NextResponse.json({ error: "You already have a photo pack." }, { status: 400 });
  const back = `https://${site.domain}/directory/owner?t=${encodeURIComponent(String(body.token))}`;
  const session = await stripe<{ id: string; url: string }>("checkout/sessions", {
    mode: "payment", customer_email: own.email,
    "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": "usd", "line_items[0][price_data][unit_amount]": String(PACK_CENTS),
    "line_items[0][price_data][product_data][name]": `AI Photo Pack: ${biz.name}`.slice(0, 250),
    "metadata[kind]": "photo_pack", "metadata[business_id]": String(biz.id), "metadata[site]": site.slug,
    success_url: `${back}&pack=1#photo-pack`, cancel_url: `${back}#photo-pack`,
  });
  return NextResponse.json({ url: session.url });
}

export async function GET(req: NextRequest) {
  await packSchema();
  const { rows } = await pool.query(`SELECT art_url FROM photo_packs WHERE business_id = $1 AND status = 'ready'`, [Number(req.nextUrl.searchParams.get("b"))]);
  if (!rows[0]?.art_url) return new NextResponse("Not found", { status: 404 });
  const r = await fetch(rows[0].art_url, { signal: AbortSignal.timeout(15000) }).catch(() => null);
  if (!r?.ok) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(await r.arrayBuffer(), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400" } });
}
