import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { sites } from "@/config/sites";

/**
 * Send one paid customer a follow-up email in the site's customer template (a correction, an update).
 *   POST /api/admin/order-email  Bearer CRON_SECRET
 *   { id (order) or listing (business id) or contact (sender's email), subject, intro (HTML, {name} is replaced), button?: {label, href}, body? (HTML), send?: true }
 * Without send:true it only returns the preview (to, subject, html) and sends nothing.
 */
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const j = await req.json().catch(() => ({}));
  // listing: the owner of a directory page (its confirmed email) instead of a paid order
  // contact: someone who wrote to a paper's contact address (only people in that log)
  const { rows } = j.contact
    ? await pool.query(`SELECT id, site_slug, NULL AS name, sender AS email FROM contact_inbox WHERE lower(sender) = lower($1) ORDER BY id DESC LIMIT 1`, [String(j.contact)])
    : j.listing
    ? await pool.query(`SELECT id, site_slug, NULL AS name, owner_email AS email FROM businesses WHERE id = $1 AND claimed`, [Number(j.listing)])
    : await pool.query(`SELECT id, site_slug, name, email FROM paid_orders WHERE id = $1`, [Number(j.id)]);
  const o = rows[0];
  if (!o?.email) return NextResponse.json({ error: "order or email not found" }, { status: 404 });
  if (!j.subject || !j.intro) return NextResponse.json({ error: "subject and intro required" }, { status: 400 });
  const site = Object.values(sites).find((s) => s.slug === o.site_slug);
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
  const { customerEmail, sendCustomer } = await import("@/lib/customer-email");
  const html = customerEmail({
    site: site?.name || "", domain: site?.domain || "", accent: site?.accent, title: String(j.title || j.subject),
    intro: String(j.intro).split("{name}").join(esc(String(o.name || "there").split(" ")[0])),
    button: j.button, body: j.body ? String(j.body) : undefined,
  });
  const subject = String(j.subject).slice(0, 180);
  if (j.send !== true) return NextResponse.json({ preview: true, to: o.email, subject, html });
  if (!process.env.RESEND_API_KEY) return NextResponse.json({ error: "email not set up" }, { status: 503 });
  const { Resend } = await import("resend");
  await sendCustomer(new Resend(process.env.RESEND_API_KEY), site?.name || "Express", { to: o.email, replyTo: process.env.SUBMISSIONS_EMAIL || "ainewss2023@gmail.com", subject, html });
  return NextResponse.json({ ok: true, sent: true, to: o.email.replace(/(.).*(@.*)/, "$1***$2") });
}
