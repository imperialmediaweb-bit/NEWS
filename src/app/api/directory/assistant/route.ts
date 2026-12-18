import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSiteByDomain, sites } from "@/config/sites";
import { getBusiness } from "@/lib/directory";
import { TZ } from "@/config/timezones";
import { llmJson } from "@/lib/llm-json";
import { bizFacts } from "@/lib/biz-facts";
import { aiSchema, slots, hhmm, newToken, cleanServices, busyFromIcal } from "@/lib/ai-assistant";

/**
 * The AI Assistant of one business (only while its $9/month plan is active).
 *   {action:"chat", slug, q, history}: answer from the listing; says when the customer wants an appointment
 *   {action:"slots", slug, service}: the bookable days and times
 *   {action:"book", slug, name, email, phone, day, minute, service, note}: an appointment request to the owner
 */
export const dynamic = "force-dynamic";
export const maxDuration = 30;
const hits = new Map<string, number[]>();
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

export async function POST(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  if (!site) return NextResponse.json({ error: "Unknown site" }, { status: 400 });
  const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  const now = Date.now(), arr = (hits.get(ip) || []).filter((t) => now - t < 3600000);
  if (arr.length >= 60) return NextResponse.json({ error: "Too many messages. Try again later." }, { status: 429 });
  arr.push(now); hits.set(ip, arr);
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  await aiSchema();
  const b = await getBusiness(site.slug, String(body.slug || ""));
  if (!b) return NextResponse.json({ error: "Business not found." }, { status: 404 });
  const biz = b as typeof b & { ai_status?: string | null; ai_services?: unknown; owner_email?: string | null; ai_ical_url?: string | null };
  if (biz.ai_status !== "active") return NextResponse.json({ error: "This assistant is not switched on." }, { status: 403 });
  const tz = TZ[site.state] || "America/New_York";
  const services = cleanServices(biz.ai_services);
  const bookable = !!(b.hours && biz.owner_email && b.claimed);
  // our own bookings block their whole length (the service's minutes), not just the start
  const ownBusy = async (id: number) => (await pool.query(`SELECT to_char(day, 'YYYY-MM-DD') AS day, minute, service FROM assistant_bookings WHERE business_id = $1 AND day >= current_date AND status <> 'declined'`, [id])).rows
    .map((r: { day: string; minute: number; service: string | null }) => ({ day: r.day, from: r.minute, to: r.minute + (services.find((x) => x.name === r.service)?.minutes || 30) }));

  if (body.action === "config") {
    const g = (b as { ai_greeting?: string | null }).ai_greeting;
    return NextResponse.json({ name: b.name, greeting: g || `Hi! I'm the assistant of ${b.name}. Ask me anything${bookable ? ", or book an appointment" : ""}.`, services, bookable });
  }
  if (body.action === "slots") {
    const svc = services.find((s) => s.name === body.service);
    const busy = [...await ownBusy(b.id), ...await busyFromIcal(biz.ai_ical_url, tz).catch(() => [])];
    return NextResponse.json({ slots: bookable ? slots(b.hours, tz, [], svc?.minutes || 30, busy) : [] });
  }

  if (body.action === "book") {
    if (!bookable) return NextResponse.json({ error: "Online booking isn't available. Please call." }, { status: 400 });
    const s = (k: string, n: number) => String(body[k] || "").replace(/[<>]/g, "").trim().slice(0, n);
    const name = s("name", 100), email = s("email", 200), phone = s("phone", 40), note = s("note", 500), day = s("day", 10), minute = Number(body.minute);
    const svc = services.find((x) => x.name === body.service);
    if (!name || !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) return NextResponse.json({ error: "Please add your name and email." }, { status: 400 });
    const busy = [...await ownBusy(b.id), ...await busyFromIcal(biz.ai_ical_url, tz).catch(() => [])];
    const ok = slots(b.hours, tz, [], svc?.minutes || 30, busy).some((d) => d.day === day && d.times.includes(minute));
    if (!ok) return NextResponse.json({ error: "That time was just taken. Please pick another." }, { status: 409 });
    const { rows: n } = await pool.query(`SELECT COUNT(*)::int n FROM assistant_bookings WHERE business_id = $1 AND created_at > now() - interval '24 hours'`, [b.id]);
    if (n[0].n >= 40) return NextResponse.json({ error: "Too many requests today. Please call." }, { status: 429 });
    const token = newToken();
    await pool.query(`INSERT INTO assistant_bookings (business_id, name, email, phone, day, minute, service, note, token) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`, [b.id, name, email, phone || null, day, minute, svc?.name || null, note || null, token]);
    if (process.env.RESEND_API_KEY) {
      const { customerEmail, sendCustomer } = await import("@/lib/customer-email");
      const { Resend } = await import("resend");
      const rs = new Resend(process.env.RESEND_API_KEY);
      const when = `${new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })} at ${hhmm(minute)}`;
      const base = `https://${site.domain}/api/directory/assistant/answer?t=${token}`;
      await sendCustomer(rs, site.name, {
        to: biz.owner_email!, replyTo: email, subject: `New appointment request: ${name}, ${when}`,
        html: customerEmail({ site: site.name, domain: site.domain, title: `Appointment request for ${b.name}`,
          intro: `<p><b>${esc(name)}</b> would like ${svc ? `<b>${esc(svc.name)}</b> ` : "an appointment "}on <b>${esc(when)}</b>.</p><p>Email: ${esc(email)}${phone ? `<br>Phone: ${esc(phone)}` : ""}${note ? `<br>Note: ${esc(note)}` : ""}</p>`,
          button: { label: "Confirm this time", href: `${base}&a=confirm` },
          body: `<p><a href="${base}&a=decline">Can't make it? Decline</a> and we'll ask them to pick another time. Or just reply to this email to talk to them.</p>` }),
      }).catch(() => null);
      await sendCustomer(rs, site.name, {
        to: email, subject: `Your request to ${b.name}`,
        html: customerEmail({ site: site.name, domain: site.domain, title: "We sent your request", intro: `<p>Thank you, ${esc(name.split(" ")[0])}. ${esc(b.name)} has your request for <b>${esc(when)}</b>${svc ? ` (${esc(svc.name)})` : ""}. You'll get an email as soon as they confirm.</p>${b.phone ? `<p>Questions? Call ${esc(b.phone)}.</p>` : ""}` }),
      }).catch(() => null);
    }
    await pool.query(`INSERT INTO business_events (business_id, kind, day, n) VALUES ($1, 'booking', current_date, 1) ON CONFLICT (business_id, kind, day) DO UPDATE SET n = business_events.n + 1`, [b.id]).catch(() => null);
    return NextResponse.json({ ok: true });
  }

  // chat
  const q = String(body.q || "").trim().slice(0, 400);
  if (q.length < 2) return NextResponse.json({ error: "Ask a question." }, { status: 400 });
  const history = (Array.isArray(body.history) ? body.history : []).slice(-6).map((h) => { const o = h as { q?: string; a?: string }; return `Customer: ${String(o.q || "").slice(0, 300)}\nAssistant: ${String(o.a || "").slice(0, 400)}`; }).join("\n");
  const { facts } = await bizFacts(site, b);
  const svcLine = services.length ? `\nServices you can book: ${services.map((s) => `${s.name} (${s.minutes} min${s.price ? `, ${s.price}` : ""})`).join("; ")}` : "";
  const out = await llmJson<{ answer: string; book: boolean }>(
    `You are the friendly assistant of "${b.name}", answering its customers on its behalf.
Use ONLY the FACTS. If the facts don't answer it (prices not listed, availability, policies), say so plainly and offer to ${bookable ? "book an appointment or " : ""}have them call${b.phone ? ` ${b.phone}` : ""}. Never invent services, prices, staff or policies. Answer in the customer's language (English or Spanish), in 1-3 short sentences.
Set "book" to true when the customer wants an appointment, a visit, a quote visit or to schedule something${bookable ? "" : " (online booking is NOT available: then tell them to call)"}.
Return JSON {"answer": "...", "book": true|false}.
FACTS:
${facts}${svcLine}
${history ? `CONVERSATION SO FAR:\n${history}\n` : ""}CUSTOMER: ${q}`, 450).catch(() => null);
  if (!out?.answer) return NextResponse.json({ error: "The assistant is busy. Please try again." }, { status: 503 });
  const answered = !/doesn'?t say|does not say|not listed|isn'?t listed|don'?t have that|no information|no dice|please call/i.test(out.answer);
  await import("@/lib/business-site").then((m) => m.siteSchema()).then(() => pool.query(`INSERT INTO business_ai_questions (business_id, q, answered) VALUES ($1, $2, $3)`, [b.id, q, answered])).catch(() => null);
  return NextResponse.json({ answer: String(out.answer).slice(0, 700), book: !!out.book && bookable, services: out.book ? services : undefined, site: sites[site.slug]?.name });
}
