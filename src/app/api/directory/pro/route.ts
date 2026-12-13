import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSiteByDomain } from "@/config/sites";
import { ownerBusinesses } from "@/lib/directory-owner";
import { stripe } from "@/lib/paid";
import { proSchema, cleanProfile, PRO_CENTS } from "@/lib/verified-pro";

/**
 * Verified Pro for an owner's own listing (owner link token required):
 *   action "profile": save the profile fields (founded, team size, services, rates, team…)
 *   action "checkout": start the $9/month subscription in Stripe
 */
export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  if (!site) return NextResponse.json({ error: "Unknown site" }, { status: 400 });
  const body = (await req.json().catch(() => ({}))) as { token?: string; business_id?: number; action?: string; profile?: Record<string, unknown> };
  const own = body.token ? await ownerBusinesses(String(body.token), site.slug) : null;
  const biz = own?.businesses.find((b: { id: number }) => b.id === Number(body.business_id));
  if (!own || !biz) return NextResponse.json({ error: "Your owner link has expired. Ask for a new one." }, { status: 401 });
  await proSchema();
  if (body.action === "profile") {
    const profile = cleanProfile(body.profile || {});
    await pool.query(`UPDATE businesses SET profile = $2, updated_at = now() WHERE id = $1`, [biz.id, JSON.stringify(profile)]);
    return NextResponse.json({ ok: true, profile });
  }
  if (body.action === "checkout") {
    if (!process.env.STRIPE_SECRET_KEY) return NextResponse.json({ error: "Payments are not set up yet." }, { status: 503 });
    if (biz.pro_status === "active") return NextResponse.json({ error: "Verified Pro is already active." }, { status: 400 });
    const back = `https://${site.domain}/directory/owner?t=${encodeURIComponent(String(body.token))}`;
    const session = await stripe<{ id: string; url: string }>("checkout/sessions", {
      mode: "subscription", customer_email: own.email,
      "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": "usd", "line_items[0][price_data][unit_amount]": String(PRO_CENTS),
      "line_items[0][price_data][recurring][interval]": "month",
      "line_items[0][price_data][product_data][name]": `Verified Pro: ${biz.name} on ${site.name}`.slice(0, 250),
      "metadata[kind]": "verified_pro", "metadata[business_id]": String(biz.id), "metadata[site]": site.slug,
      "subscription_data[metadata][kind]": "verified_pro", "subscription_data[metadata][business_id]": String(biz.id),
      success_url: `${back}&pro=1`, cancel_url: back,
    });
    return NextResponse.json({ url: session.url });
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
