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
  CREATE INDEX IF NOT EXISTS assistant_bookings_biz ON assistant_bookings (business_id, day);`).catch(() => { ready = null; }));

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
