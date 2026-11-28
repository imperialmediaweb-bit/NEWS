import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSiteByDomain } from "@/config/sites";
import { stripe } from "@/lib/paid";
import { upgradeSig, namedStates, bundleCents } from "@/lib/upgrade-offer";

/** The "publish nationwide" button in the upgrade email: Stripe checkout for the network price minus what was paid. */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  const id = Number(req.nextUrl.searchParams.get("o")), s = req.nextUrl.searchParams.get("s") || "";
  const page = (t: string) => new NextResponse(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:system-ui,sans-serif;max-width:520px;margin:60px auto;padding:0 16px;font-size:17px">${t}</body>`, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  if (!site || !id || s !== upgradeSig(id)) return page("This link is not valid.");
  const { rows } = await pool.query(`SELECT * FROM paid_orders WHERE id = $1`, [id]);
  const o = rows[0];
  if (!o) return page("This link is not valid.");
  if (o.upgraded_order_id) return page("Done already: your release is going out in those states. You'll get the links by email.");
  if (o.upgrade_offered_at && Date.now() - new Date(o.upgrade_offered_at).getTime() > 14 * 86400_000) return page("This offer has expired. Reply to our email and we'll help you.");
  if (!process.env.STRIPE_SECRET_KEY) return page("Payments are not available right now.");
  const states = namedStates(o);
  if (!states.length) return page("Reply to our email and tell us which states you'd like; we'll set it up for you.");
  const session = await stripe<{ url: string }>("checkout/sessions", {
    mode: "payment", customer_email: o.email, "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][unit_amount]": String(bundleCents(o.cents, states.length)),
    "line_items[0][price_data][product_data][name]": `Press release "${o.title}" in ${states.length} more state${states.length === 1 ? "" : "s"}: ${states.map((x) => x.state).join(", ")}`.slice(0, 250),
    "metadata[kind]": "network_upgrade", "metadata[paid_order_id]": String(o.id),
    success_url: `https://${site.domain}/press-release?upgraded=1`, cancel_url: `https://${site.domain}/press-release`,
  });
  return NextResponse.redirect(session.url, 303);
}
