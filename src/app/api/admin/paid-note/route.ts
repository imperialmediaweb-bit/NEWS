import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import pool from "@/lib/db";
import { sites } from "@/config/sites";
import { customerEmail } from "@/lib/customer-email";

/**
 * One-off apology for a paid order: the shared Stripe account made Media Chief
 * send the buyer its own "send us your article" email. GET ?id=ORDER_ID (admin key).
 */
export const dynamic = "force-dynamic";
const esc = (x: unknown) => String(x ?? "").replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);

export async function GET(req: NextRequest) {
  const key = req.nextUrl.searchParams.get("key") || req.headers.get("authorization")?.replace("Bearer ", "");
  if (!process.env.CRON_SECRET || key !== process.env.CRON_SECRET) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { rows } = await pool.query(`SELECT * FROM paid_orders WHERE id = $1`, [Number(req.nextUrl.searchParams.get("id"))]);
  const o = rows[0];
  const site = o && sites[o.site_slug];
  if (!o || !site || !o.email || !o.article_slug) return NextResponse.json({ error: "Order not found or not published" }, { status: 404 });
  if (!process.env.RESEND_API_KEY) return NextResponse.json({ error: "No email key" }, { status: 500 });
  const link = `https://${site.domain}/${o.article_slug}`;
  const r = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: `${site.name} <contact@alabama-express.com>`, to: o.email, replyTo: process.env.SUBMISSIONS_EMAIL || "ainewss2023@gmail.com",
    subject: `Please ignore the "Media Chief" email: your release is live on ${site.name}`,
    html: customerEmail({
      site: site.name, domain: site.domain, accent: site.accent,
      title: "Nothing else is needed from you",
      intro: `<p>Hello ${esc(o.name || "")},</p><p>Our payment system sent you, by mistake, a second confirmation signed "Media Chief" that asks you to send an article. Please ignore it: you were not charged twice, and there is nothing to send.</p><p>Your press release <b>${esc(o.title)}</b> is already published on ${esc(site.name)}, as ordered.</p>`,
      button: { label: `Read it on ${site.name}`, href: link },
      body: `<p>Sorry for the confusion, and thank you for choosing ${esc(site.name)}.</p>`,
    }),
  }).catch((e) => ({ error: String(e) }));
  return NextResponse.json({ ok: !("error" in (r || {}) && (r as { error?: unknown }).error), to: o.email.replace(/^(.).*@/, "$1***@") });
}
