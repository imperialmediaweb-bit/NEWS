import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSiteByDomain } from "@/config/sites";
import { ownerBusinesses } from "@/lib/directory-owner";
import { stripe } from "@/lib/paid";
import { aiSchema, AI_CENTS, BUNDLE_CENTS, cleanServices, newToken, hhmm } from "@/lib/ai-assistant";

/**
 * The owner's side of the AI Assistant (owner link token required):
 *   action "save": services (name, minutes, price) and the greeting
 *   action "checkout": start the $9/month subscription
 */
export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  if (!site) return NextResponse.json({ error: "Unknown site" }, { status: 400 });
  const body = (await req.json().catch(() => ({}))) as { token?: string; business_id?: number; action?: string; services?: unknown; greeting?: string; ical_url?: string };
  const own = body.token ? await ownerBusinesses(String(body.token), site.slug) : null;
  const biz = own?.businesses.find((b: { id: number }) => b.id === Number(body.business_id));
  if (!own || !biz) return NextResponse.json({ error: "Your owner link has expired. Ask for a new one." }, { status: 401 });
  await aiSchema();
  if (body.action === "save") {
    const services = cleanServices(body.services);
    const greeting = String(body.greeting || "").replace(/<[^>]*>/g, "").replace(/[<>]/g, "").trim().slice(0, 200) || null;
    const ical = String(body.ical_url || "").trim().replace(/^webcal:/i, "https:").slice(0, 600);
    if (ical && !/^https:\/\/\S+$/.test(ical)) return NextResponse.json({ error: "The calendar link should start with https:// (Google: Settings › your calendar › Secret address in iCal format)." }, { status: 400 });
    await pool.query(`UPDATE businesses SET ai_services = $2, ai_greeting = $3, ai_ical_url = $4, ai_feed_key = COALESCE(ai_feed_key, $5), updated_at = now() WHERE id = $1`, [biz.id, JSON.stringify(services), greeting, ical || null, newToken()]);
    return NextResponse.json({ ok: true, services });
  }
  if (body.action === "bookings") {
    const { rows } = await pool.query(`SELECT name, to_char(day, 'Dy Mon DD') AS day, minute, service, status, token FROM assistant_bookings WHERE business_id = $1 AND day >= current_date ORDER BY day, minute LIMIT 30`, [biz.id]);
    return NextResponse.json({ bookings: rows.map((r: { name: string; day: string; minute: number; service: string | null; status: string; token: string }) => ({ name: r.name, day: r.day, time: hhmm(r.minute), service: r.service, status: r.status, token: r.token })) });
  }
  if (body.action === "checkout" || body.action === "bundle") {
    if (!process.env.STRIPE_SECRET_KEY) return NextResponse.json({ error: "Payments are not set up yet." }, { status: 503 });
    if (biz.ai_status === "active") return NextResponse.json({ error: "Your assistant is already on." }, { status: 400 });
    const bundle = body.action === "bundle";
    if (bundle && biz.pro_status === "active") return NextResponse.json({ error: "You already have Verified Pro: add the assistant on its own." }, { status: 400 });
    const back = `https://${site.domain}/directory/owner?t=${encodeURIComponent(String(body.token))}`;
    const session = await stripe<{ id: string; url: string }>("checkout/sessions", {
      mode: "subscription", customer_email: own.email,
      "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": "usd", "line_items[0][price_data][unit_amount]": String(bundle ? BUNDLE_CENTS : AI_CENTS),
      "line_items[0][price_data][recurring][interval]": "month",
      "line_items[0][price_data][product_data][name]": `${bundle ? "Verified Pro + AI Assistant" : "AI Assistant"}: ${biz.name}`.slice(0, 250),
      "metadata[kind]": bundle ? "pro_ai_bundle" : "ai_assistant", "metadata[business_id]": String(biz.id), "metadata[site]": site.slug,
      "subscription_data[metadata][kind]": bundle ? "pro_ai_bundle" : "ai_assistant", "subscription_data[metadata][business_id]": String(biz.id),
      success_url: `${back}&ai=1#assistant`, cancel_url: `${back}#assistant`,
    });
    return NextResponse.json({ url: session.url });
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
