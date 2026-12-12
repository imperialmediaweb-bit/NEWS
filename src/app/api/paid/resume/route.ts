import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { stripe } from "@/lib/paid";
import { resumeOk } from "@/lib/cart-recovery";
import { sites } from "@/config/sites";

export const dynamic = "force-dynamic";

/** Reopen payment for an unpaid order (link from the reminder email): a fresh Stripe session with the old one's details. */
export async function GET(req: NextRequest) {
  const id = Number(req.nextUrl.searchParams.get("id"));
  const t = req.nextUrl.searchParams.get("t") || "";
  if (!id || !resumeOk(id, t)) return new NextResponse("This link is not valid.", { status: 403 });
  const { rows } = await pool.query("SELECT * FROM paid_orders WHERE id = $1", [id]);
  const o = rows[0];
  const site = o && sites[o.site_slug];
  if (!o || !site) return new NextResponse("Order not found.", { status: 404 });
  if (o.status !== "awaiting_payment") return NextResponse.redirect(`https://${site.domain}/?paid=1`, 303);
  if (Date.now() - new Date(o.created_at).getTime() > 30 * 86400_000) return new NextResponse("This order has expired. Please start a new one.", { status: 410 });
  try {
    const res = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(o.stripe_session)}?expand[]=line_items`, {
      headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` },
    });
    const old = (await res.json()) as {
      mode?: string; status?: string; url?: string; success_url?: string; cancel_url?: string; metadata?: Record<string, string>;
      line_items?: { data?: { description?: string }[] };
    };
    if (!res.ok) throw new Error("stripe");
    if (old.status === "open" && old.url) return NextResponse.redirect(old.url, 303);
    if (old.status === "complete") return NextResponse.redirect(`https://${site.domain}/?paid=1`, 303);
    if (old.mode !== "payment") return NextResponse.redirect(`https://${site.domain}/directory/join`, 303);
    const params: Record<string, string> = {
      mode: "payment",
      customer_email: o.email,
      "line_items[0][quantity]": "1",
      "line_items[0][price_data][currency]": "usd",
      "line_items[0][price_data][unit_amount]": String(o.cents),
      "line_items[0][price_data][product_data][name]": (old.line_items?.data?.[0]?.description || o.title).slice(0, 250),
      success_url: old.success_url || `https://${site.domain}/?paid=1`,
      cancel_url: old.cancel_url || `https://${site.domain}/`,
    };
    for (const [k, v] of Object.entries(old.metadata || {})) params[`metadata[${k}]`] = v;
    params["metadata[order_id]"] = String(o.id);
    const s = await stripe<{ id: string; url: string }>("checkout/sessions", params);
    await pool.query("UPDATE paid_orders SET stripe_session = $2 WHERE id = $1 AND status = 'awaiting_payment'", [o.id, s.id]);
    return NextResponse.redirect(s.url, 303);
  } catch {
    return new NextResponse("We couldn't reopen the payment right now. Please reply to our email and we'll help.", { status: 502 });
  }
}
