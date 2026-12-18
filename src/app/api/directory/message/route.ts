import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSiteByDomain } from "@/config/sites";
import { getBusiness } from "@/lib/directory";
import { siteSchema } from "@/lib/business-site";
import { Resend } from "resend";

/**
 * "Message this business" on a directory listing: the reader's message goes to the owner by
 * email (a reply goes straight to the reader) and is kept as a lead. Only listings with an owner
 * we can reach take messages. Free for both sides.
 */
export const dynamic = "force-dynamic";
const recent = new Map<string, number[]>();
export async function POST(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  const b = (await req.json().catch(() => ({}))) as Record<string, string>;
  if (!site) return NextResponse.json({ error: "Unknown site" }, { status: 400 });
  if (b.website) return NextResponse.json({ ok: true }); // honeypot
  const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  const now = Date.now(), arr = (recent.get(ip) || []).filter((t) => now - t < 3600000);
  if (arr.length >= 4) return NextResponse.json({ error: "Too many messages. Try again later." }, { status: 429 });
  arr.push(now); recent.set(ip, arr);
  const s = (k: string, n: number) => String(b[k] || "").trim().slice(0, n);
  const name = s("name", 100), email = s("email", 200), phone = s("phone", 40), message = s("message", 2000);
  if (!name || (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email) && phone.replace(/\D/g, "").length < 7) || message.length < 10) return NextResponse.json({ error: "Please add your name, an email or phone, and a message." }, { status: 400 });
  if ((message.match(/https?:\/\/|www\./gi) || []).length > 1) return NextResponse.json({ error: "Please leave links out of the message." }, { status: 400 });
  const biz = (await getBusiness(site.slug, s("slug", 200))) as (Awaited<ReturnType<typeof getBusiness>> & { owner_email?: string | null }) | null;
  if (!biz || !biz.owner_email || !biz.claimed) return NextResponse.json({ error: "This business isn't taking messages here yet. Please call them." }, { status: 400 });
  if (!process.env.RESEND_API_KEY) return NextResponse.json({ error: "Messages are not available right now." }, { status: 503 });
  await siteSchema();
  // one business gets at most 20 messages a day through us
  const { rows: cnt } = await pool.query(`SELECT COUNT(*)::int n FROM business_leads WHERE business_id = $1 AND created_at > now() - interval '24 hours'`, [biz.id]).catch(() => ({ rows: [{ n: 0 }] }));
  if ((cnt[0]?.n || 0) >= 20) return NextResponse.json({ error: "This business has received many messages today. Please call them." }, { status: 429 });
  await pool.query(`INSERT INTO business_leads (business_id, name, email, phone, message) VALUES ($1,$2,$3,$4,$5)`, [biz.id, name, email || null, phone || null, message]);
  await pool.query(`INSERT INTO business_events (business_id, kind, day, n) VALUES ($1, 'message', current_date, 1) ON CONFLICT (business_id, kind, day) DO UPDATE SET n = business_events.n + 1`, [biz.id]).catch(() => null);
  const e = (x: string) => x.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const { customerEmail, sendCustomer } = await import("@/lib/customer-email");
  await sendCustomer(new Resend(process.env.RESEND_API_KEY), site.name, {
    to: biz.owner_email, ...(email ? { replyTo: email } : {}),
    subject: `New customer message for ${biz.name}`.slice(0, 150),
    html: customerEmail({
      site: site.name, domain: site.domain, accent: site.accent,
      title: "You have a new customer message",
      intro: `<p><b>${e(name)}</b>${email ? ` &lt;${e(email)}&gt;` : ""}${phone ? ` · ${e(phone)}` : ""} wrote to <b>${e(biz.name)}</b> from your page on ${e(site.name)}:</p><blockquote style="margin:14px 0;padding:12px 16px;background:#f8f5ee;border-left:4px solid #0b2545">${e(message).replace(/\n/g, "<br>")}</blockquote>`,
      body: `<p>${email ? "<b>Reply to this email</b> to answer them directly." : `Call them at <b>${e(phone)}</b>.`}</p><p style="font-size:13px;color:#6b7280">This came through your free listing: https://${site.domain}/directory/listing/${biz.slug}. We don't charge for messages.</p>`,
    }),
  }).catch(() => null);
  return NextResponse.json({ ok: true });
}
