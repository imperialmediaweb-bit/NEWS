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
  ALTER TABLE businesses ADD COLUMN IF NOT EXISTS ai_report_at TIMESTAMPTZ;`).catch(() => { ready = null; }));

export async function aiActive(businessId: number) {
  await aiSchema();
  const { rows } = await pool.query(`SELECT ai_status = 'active' AS on FROM businesses WHERE id = $1`, [businessId]).catch(() => ({ rows: [] as { on: boolean }[] }));
  return !!rows[0]?.on;
}

/** Bookable days and half-hour slots for the next 14 days, inside the opening hours, in the business's time zone. */
export function slots(hours: string | null, tz: string, taken: Array<{ day: string; minute: number }> = [], minutes = 30) {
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
    return { name: String(o.name || "").replace(/[<>]/g, "").trim().slice(0, 60), minutes, price: String(o.price || "").replace(/[<>]/g, "").trim().slice(0, 30) || undefined };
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
