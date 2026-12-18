import crypto from "crypto";
import pool from "@/lib/db";
import { parseHours, type Week } from "@/lib/opening-hours";

/**
 * AI Assistant ($9/month): answers a business's customers around the clock,
 * on its listing and on the owner's own website (one line of code), and takes
 * appointment requests inside the opening hours. The owner confirms or
 * declines each request with one click; the customer is told by email.
 */
export const AI_CENTS = Number(process.env.PRICE_AI_ASSISTANT_CENTS || 900);
/** Verified Pro + AI Assistant together, one subscription. */
export const BUNDLE_CENTS = Number(process.env.PRICE_PRO_AI_BUNDLE_CENTS || 1500);
let ready: Promise<unknown> | null = null;
export const aiSchema = () => (ready ??= pool.query(`ALTER TABLE businesses ADD COLUMN IF NOT EXISTS ai_status VARCHAR(12);
  ALTER TABLE businesses ADD COLUMN IF NOT EXISTS ai_sub TEXT;
  ALTER TABLE businesses ADD COLUMN IF NOT EXISTS ai_services JSONB;
  ALTER TABLE businesses ADD COLUMN IF NOT EXISTS ai_greeting TEXT;
  CREATE TABLE IF NOT EXISTS assistant_bookings (id SERIAL PRIMARY KEY, business_id INT NOT NULL, name TEXT NOT NULL, email TEXT, phone TEXT,
    day DATE NOT NULL, minute INT NOT NULL, service TEXT, note TEXT, status VARCHAR(12) NOT NULL DEFAULT 'requested', token TEXT NOT NULL UNIQUE, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
  CREATE INDEX IF NOT EXISTS assistant_bookings_biz ON assistant_bookings (business_id, day);
  ALTER TABLE assistant_bookings ADD COLUMN IF NOT EXISTS reminded_at TIMESTAMPTZ;
  ALTER TABLE assistant_bookings ADD COLUMN IF NOT EXISTS review_asked_at TIMESTAMPTZ;
  ALTER TABLE businesses ADD COLUMN IF NOT EXISTS ai_report_at TIMESTAMPTZ;
  ALTER TABLE businesses ADD COLUMN IF NOT EXISTS ai_ical_url TEXT;
  ALTER TABLE businesses ADD COLUMN IF NOT EXISTS ai_feed_key TEXT;`).catch(() => { ready = null; }));

export async function aiActive(businessId: number) {
  await aiSchema();
  const { rows } = await pool.query(`SELECT ai_status = 'active' AS on FROM businesses WHERE id = $1`, [businessId]).catch(() => ({ rows: [] as { on: boolean }[] }));
  return !!rows[0]?.on;
}

/** Bookable days and half-hour slots for the next 14 days, inside the opening hours, in the business's time zone. */
export function slots(hours: string | null, tz: string, taken: Array<{ day: string; minute: number }> = [], minutes = 30, busy: Array<{ day: string; from: number; to: number }> = []) {
  const week: Week | null = parseHours(hours);
  if (!week) return [];
  const now = new Date();
  const local = new Date(now.toLocaleString("en-US", { timeZone: tz }));
  const nowMin = local.getHours() * 60 + local.getMinutes();
  const out: Array<{ day: string; label: string; times: number[] }> = [];
  for (let i = 0; i < 14; i++) {
    const d = new Date(local.getFullYear(), local.getMonth(), local.getDate() + i);
    const dow = (d.getDay() + 6) % 7; // Mo..Su
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const times: number[] = [];
    for (const [a, b] of week[dow]) {
      if (a === 0 && b === 1440) continue; // "open 24 hours" is not an appointment window
      for (let m = Math.ceil(a / 30) * 30; m + minutes <= b; m += 30) {
        if (i === 0 && m < nowMin + 120) continue; // at least two hours' notice
        if (taken.some((t) => t.day === day && t.minute === m)) continue;
        if (busy.some((x) => x.day === day && m < x.to && m + minutes > x.from)) continue; // the owner's own calendar
        times.push(m);
      }
    }
    if (times.length) out.push({ day, label: d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }), times });
  }
  return out;
}

export const hhmm = (m: number) => `${((Math.floor(m / 60) + 11) % 12) + 1}:${String(m % 60).padStart(2, "0")} ${m < 720 ? "AM" : "PM"}`;
export const newToken = () => crypto.randomBytes(18).toString("hex");

export type Service = { name: string; minutes: number; price?: string };
export function cleanServices(v: unknown): Service[] {
  if (!Array.isArray(v)) return [];
  return v.slice(0, 15).map((x) => {
    const o = (x || {}) as Record<string, unknown>;
    const minutes = [15, 30, 45, 60, 90, 120].includes(Number(o.minutes)) ? Number(o.minutes) : 30;
    const clean = (v: unknown, n: number) => String(v || "").replace(/<[^>]*>/g, "").replace(/[<>]/g, "").trim().slice(0, n);
    return { name: clean(o.name, 60), minutes, price: clean(o.price, 30) || undefined };
  }).filter((x) => x.name.length > 1);
}

const escH = (x: string) => String(x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

/**
 * Runs with the hourly jobs: a reminder the day before a confirmed appointment, a review
 * request the day after it, and a weekly report to each owner with the assistant switched on.
 */
export async function assistantFollowups() {
  if (!process.env.RESEND_API_KEY) return 0;
  await aiSchema();
  const { sites } = await import("@/config/sites");
  const { customerEmail, sendCustomer } = await import("@/lib/customer-email");
  const { Resend } = await import("resend");
  const rs = new Resend(process.env.RESEND_API_KEY);
  let n = 0;
  const when = (day: string, m: number) => `${new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })} at ${hhmm(m)}`;

  // 1) reminder: confirmed, tomorrow
  const { rows: rem } = await pool.query(`UPDATE assistant_bookings x SET reminded_at = now() FROM businesses b
    WHERE b.id = x.business_id AND x.status = 'confirmed' AND x.reminded_at IS NULL AND x.day = current_date + 1
    RETURNING x.name, x.email, to_char(x.day, 'YYYY-MM-DD') AS day, x.minute, x.service, b.name AS biz, b.slug, b.site_slug, b.phone, b.address, b.city`);
  for (const r of rem) {
    const site = sites[r.site_slug]; if (!site || !r.email) continue;
    await sendCustomer(rs, site.name, { to: r.email, subject: `Reminder: ${r.biz} tomorrow at ${hhmm(r.minute)}`,
      html: customerEmail({ site: site.name, domain: site.domain, title: "See you tomorrow", intro: `<p>Hi ${escH(String(r.name).split(" ")[0])}, a quick reminder of ${r.service ? `<b>${escH(r.service)}</b> ` : "your appointment "}at <b>${escH(r.biz)}</b> on <b>${escH(when(r.day, r.minute))}</b>.</p><p>${escH([r.address, r.city].filter(Boolean).join(", "))}${r.phone ? `<br>Can't make it? Please call ${escH(r.phone)}.` : ""}</p>`, button: { label: "Directions and details", href: `https://${site.domain}/directory/listing/${r.slug}` } }) }).catch(() => null);
    n++;
  }

  // 2) review request: confirmed, one to three days ago
  const { rows: rev } = await pool.query(`UPDATE assistant_bookings x SET review_asked_at = now() FROM businesses b
    WHERE b.id = x.business_id AND x.status = 'confirmed' AND x.review_asked_at IS NULL AND x.day BETWEEN current_date - 3 AND current_date - 1
    RETURNING x.name, x.email, x.service, b.name AS biz, b.slug, b.site_slug`);
  for (const r of rev) {
    const site = sites[r.site_slug]; if (!site || !r.email) continue;
    await sendCustomer(rs, site.name, { to: r.email, subject: `How was your visit to ${r.biz}?`,
      html: customerEmail({ site: site.name, domain: site.domain, title: `How did ${r.biz} do?`, intro: `<p>Hi ${escH(String(r.name).split(" ")[0])}, thanks for booking through ${escH(site.name)}. A short review helps your neighbours choose, and helps ${escH(r.biz)} too. It takes a minute.</p>`, button: { label: "Leave a review", href: `https://${site.domain}/directory/listing/${r.slug}?utm_source=booking_review#review` } }) }).catch(() => null);
    n++;
  }

  // 3) weekly report to the owner
  const { rows: owners } = await pool.query(`UPDATE businesses SET ai_report_at = now() WHERE id IN (
      SELECT id FROM businesses WHERE ai_status = 'active' AND owner_email IS NOT NULL AND (ai_report_at IS NULL OR ai_report_at < now() - interval '7 days') LIMIT 50)
    RETURNING id, name, slug, site_slug, owner_email`);
  for (const o of owners) {
    const site = sites[o.site_slug]; if (!site) continue;
    const [{ rows: q }, { rows: bk }, { rows: miss }] = await Promise.all([
      pool.query(`SELECT COUNT(*)::int n FROM business_ai_questions WHERE business_id = $1 AND created_at > now() - interval '7 days'`, [o.id]).catch(() => ({ rows: [{ n: 0 }] })),
      pool.query(`SELECT COUNT(*)::int n, COUNT(*) FILTER (WHERE status = 'confirmed')::int c FROM assistant_bookings WHERE business_id = $1 AND created_at > now() - interval '7 days'`, [o.id]),
      pool.query(`SELECT q FROM business_ai_questions WHERE business_id = $1 AND NOT answered AND created_at > now() - interval '7 days' ORDER BY created_at DESC LIMIT 5`, [o.id]).catch(() => ({ rows: [] })),
    ]);
    if (!q[0].n && !bk[0].n) continue; // nothing to tell
    const { newOwnerToken } = await import("@/lib/directory-owner");
    const t = await newOwnerToken(o.owner_email, o.site_slug);
    await sendCustomer(rs, site.name, { to: o.owner_email, subject: `Your AI Assistant this week: ${q[0].n} question${q[0].n === 1 ? "" : "s"}, ${bk[0].n} booking${bk[0].n === 1 ? "" : "s"}`,
      html: customerEmail({ site: site.name, domain: site.domain, title: `${o.name}: your week`,
        intro: `<p><b>${q[0].n}</b> customer question${q[0].n === 1 ? "" : "s"} answered · <b>${bk[0].n}</b> booking request${bk[0].n === 1 ? "" : "s"} (${bk[0].c} confirmed).</p>${miss.length ? `<p>Your listing didn't have the answer to these. Add it to your page and the assistant will know next time:</p><ul>${miss.map((m: { q: string }) => `<li>${escH(m.q)}</li>`).join("")}</ul>` : ""}`,
        button: { label: "Open my dashboard", href: `https://${site.domain}/directory/owner?t=${t}#assistant` } }) }).catch(() => null);
    n++;
  }
  return n;
}

/**
 * The owner's own calendar (Google "secret address in iCal format", Apple, Outlook): its events,
 * as busy blocks per local day and minute, for the next 15 days. Cached 10 minutes.
 */
const icalCache = new Map<string, { at: number; busy: Array<{ day: string; from: number; to: number }> }>();
export async function busyFromIcal(url: string | null | undefined, tz: string) {
  if (!url || !/^https:\/\//.test(url)) return [];
  const hit = icalCache.get(url);
  if (hit && Date.now() - hit.at < 10 * 60e3) return hit.busy;
  const r = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { "User-Agent": "Mozilla/5.0 (calendar sync)" } }).catch(() => null);
  if (!r?.ok) return hit?.busy || [];
  const text = (await r.text()).replace(/\r?\n[ \t]/g, ""); // unfold lines
  const busy: Array<{ day: string; from: number; to: number }> = [];
  const local = (d: Date) => { const x = new Date(d.toLocaleString("en-US", { timeZone: tz })); return { day: `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`, min: x.getHours() * 60 + x.getMinutes() }; };
  const parse = (line: string | undefined) => {
    if (!line) return null;
    const v = line.split(":").pop()!.trim();
    if (/^\d{8}$/.test(v)) return { allDay: true, day: `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}` };
    const m = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
    if (!m) return null;
    if (m[7] === "Z") return { allDay: false, ...local(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]))) };
    return { allDay: false, day: `${m[1]}-${m[2]}-${m[3]}`, min: +m[4] * 60 + +m[5] }; // floating or TZID: taken as the business's local time
  };
  const horizon = Date.now() + 16 * 864e5;
  for (const ev of text.split("BEGIN:VEVENT").slice(1)) {
    const body = ev.split("END:VEVENT")[0];
    if (/^TRANSP:TRANSPARENT/m.test(body) || /^STATUS:CANCELLED/m.test(body)) continue;
    const a = parse(body.match(/^DTSTART[^\n]*/m)?.[0]), b = parse(body.match(/^DTEND[^\n]*/m)?.[0]);
    if (!a) continue;
    if (Date.parse(a.day) > horizon || Date.parse(a.day) < Date.now() - 2 * 864e5) continue;
    if (a.allDay) { busy.push({ day: a.day, from: 0, to: 1440 }); continue; }
    const s0 = a as { day: string; min: number }, e0 = (b && !b.allDay ? b : { day: s0.day, min: s0.min + 60 }) as { day: string; min: number };
    busy.push({ day: s0.day, from: s0.min, to: e0.day === s0.day ? e0.min : 1440 });
  }
  icalCache.set(url, { at: Date.now(), busy });
  return busy;
}

/** Our bookings as an iCal feed the owner subscribes to in Google Calendar, Apple Calendar or Outlook. */
export function bookingsIcs(name: string, tz: string, rows: Array<{ id: number; name: string; email: string | null; phone: string | null; day: string; minute: number; service: string | null; note: string | null; status: string; minutes: number }>) {
  const p = (n: number) => String(n).padStart(2, "0");
  const dt = (day: string, m: number) => `${day.replace(/-/g, "")}T${p(Math.floor(m / 60))}${p(m % 60)}00`;
  const esc = (x: string) => x.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  const ev = rows.map((r) => ["BEGIN:VEVENT", `UID:booking-${r.id}@express-guide`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
    `DTSTART;TZID=${tz}:${dt(r.day, r.minute)}`, `DTEND;TZID=${tz}:${dt(r.day, r.minute + r.minutes)}`,
    `SUMMARY:${esc(`${r.status === "confirmed" ? "" : "[Request] "}${r.service ? `${r.service}: ` : ""}${r.name}`)}`,
    `DESCRIPTION:${esc([r.email && `Email: ${r.email}`, r.phone && `Phone: ${r.phone}`, r.note && `Note: ${r.note}`, `Status: ${r.status}`].filter(Boolean).join("\n"))}`,
    `STATUS:${r.status === "confirmed" ? "CONFIRMED" : "TENTATIVE"}`, "END:VEVENT"].join("\r\n"));
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Express Business Guide//Bookings//EN", `X-WR-CALNAME:${esc(`${name} bookings`)}`, `X-WR-TIMEZONE:${tz}`, ...ev, "END:VCALENDAR"].join("\r\n");
}
