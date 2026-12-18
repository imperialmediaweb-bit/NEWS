import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { sites } from "@/config/sites";
import { aiSchema, hhmm } from "@/lib/ai-assistant";

/** The owner's one-click answer to an appointment request: confirm or decline; the customer is told. */
export const dynamic = "force-dynamic";
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

export async function GET(req: NextRequest) {
  await aiSchema();
  const t = (req.nextUrl.searchParams.get("t") || "").slice(0, 64), a = req.nextUrl.searchParams.get("a") === "decline" ? "declined" : "confirmed";
  const { rows } = await pool.query(`UPDATE assistant_bookings x SET status = $2 FROM businesses b WHERE x.token = $1 AND x.status = 'requested' AND b.id = x.business_id
    RETURNING x.name, x.email, to_char(x.day, 'YYYY-MM-DD') AS day, x.minute, x.service, b.name AS biz, b.slug, b.site_slug, b.phone, b.address, b.city`, [t, a]);
  const r = rows[0];
  const msg = (h: string, p: string) => new NextResponse(`<!doctype html><meta name="viewport" content="width=device-width"><body style="font-family:Arial;max-width:520px;margin:60px auto;padding:0 20px"><h1 style="font-size:24px">${h}</h1><p style="font-size:17px;color:#374151">${p}</p></body>`, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  if (!r) return msg("Already answered", "This request was already confirmed or declined.");
  const site = sites[r.site_slug];
  const when = `${new Date(`${r.day}T12:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })} at ${hhmm(r.minute)}`;
  if (process.env.RESEND_API_KEY && site) {
    const { customerEmail, sendCustomer } = await import("@/lib/customer-email");
    const { Resend } = await import("resend");
    await sendCustomer(new Resend(process.env.RESEND_API_KEY), site.name, {
      to: r.email,
      subject: a === "confirmed" ? `Confirmed: ${r.biz}, ${when}` : `${r.biz} can't make that time`,
      html: customerEmail(a === "confirmed"
        ? { site: site.name, domain: site.domain, title: "Your appointment is confirmed", intro: `<p>${esc(r.biz)} confirmed ${r.service ? `<b>${esc(r.service)}</b> ` : "your appointment "}on <b>${esc(when)}</b>.</p><p>${esc([r.address, r.city].filter(Boolean).join(", "))}${r.phone ? `<br>Phone: ${esc(r.phone)}` : ""}</p>`, button: { label: "See their page", href: `https://${site.domain}/directory/listing/${r.slug}` } }
        : { site: site.name, domain: site.domain, title: "Please pick another time", intro: `<p>Sorry, ${esc(r.biz)} can't make <b>${esc(when)}</b>. Pick another time and they'll confirm it.</p>`, button: { label: "Choose another time", href: `https://${site.domain}/embed/assistant/${r.slug}?book=1` } }),
    }).catch(() => null);
  }
  return msg(a === "confirmed" ? "✓ Confirmed" : "Declined", a === "confirmed" ? `${esc(r.name)} has been told: ${esc(when)}. ` : `${esc(r.name)} has been asked to pick another time.`);
}
