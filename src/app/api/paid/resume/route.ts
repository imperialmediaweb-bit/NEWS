import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { sites } from "@/config/sites";
import { PRODUCTS, stripe, type Product } from "@/lib/paid";
import { resumeSig } from "@/lib/abandoned-orders";

/** From the reminder email: a fresh Stripe checkout for an unpaid order, same price and text. */
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const id = Number(req.nextUrl.searchParams.get("o")), s = req.nextUrl.searchParams.get("s") || "";
  const host = req.headers.get("host") || "";
  if (!id || s !== resumeSig(id)) return NextResponse.redirect(`https://${host}/press-release`, 303);
  const { rows } = await pool.query(`SELECT id, site_slug, product, email, cents, status, listing_category FROM paid_orders WHERE id = $1`, [id]);
  const o = rows[0];
  const site = o ? sites[o.site_slug] : null;
  if (!o || !site) return NextResponse.redirect(`https://${host}/press-release`, 303);
  const back = o.product === "obituary" ? "obituaries/submit" : o.product === "press_release" ? "press-release" : o.product === "owner_interview" ? "meet-the-owner" : o.product === "grand_opening" ? "grand-opening" : "promote";
  // monthly guide spots start again from their own form, never as a one-time payment
  if (["guide_sponsor", "guide_casino", "guide_stop"].includes(o.product)) return NextResponse.redirect(`https://${site.domain}/guide/${o.listing_category}/advertise`, 303);
  if (o.product === "spotlight_pack") return NextResponse.redirect(`https://${site.domain}/directory/agencies`, 303);
  // towns are chosen again on their own page, so the list and the price are checked again
  if (o.product === "extra_towns") {
    const { rows: t } = await pool.query(`SELECT b.slug, p.body FROM paid_orders p JOIN businesses b ON b.id = p.business_id WHERE p.id = $1`, [id]);
    return NextResponse.redirect(t[0] ? `https://${site.domain}/directory/towns?b=${t[0].slug}${o.status === "awaiting_payment" ? `&towns=${encodeURIComponent(String(t[0].body).split("\n").join("|"))}` : "&paid=1"}` : `https://${site.domain}/directory`, 303);
  }
  if (o.status !== "awaiting_payment" || o.product === "listing") return NextResponse.redirect(`https://${site.domain}/${back}?paid=1`, 303);
  const session = await stripe<{ id: string; url: string }>("checkout/sessions", {
    mode: "payment", customer_email: o.email,
    "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][unit_amount]": String(o.cents),
    "line_items[0][price_data][product_data][name]": `${PRODUCTS[o.product as Product]?.name || "Order"} — ${site.name}`,
    "metadata[order_id]": String(o.id), "metadata[site]": site.slug,
    success_url: `https://${site.domain}/${back}?paid=1`, cancel_url: `https://${site.domain}/${back}?cancelled=1`,
  }).catch(() => null);
  if (!session?.url) return NextResponse.redirect(`https://${site.domain}/${back}?cancelled=1`, 303);
  await pool.query(`UPDATE paid_orders SET stripe_session = $2 WHERE id = $1 AND status = 'awaiting_payment'`, [o.id, session.id]);
  return NextResponse.redirect(session.url, 303);
}
