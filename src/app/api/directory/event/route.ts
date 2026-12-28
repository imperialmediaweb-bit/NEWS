import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSiteByDomain } from "@/config/sites";
import { ownerBusinesses } from "@/lib/directory-owner";
import { eventSchema } from "@/lib/business-events";

/** An owner posts (or deletes) an event for their business. Owner link token required. */
export const dynamic = "force-dynamic";
const clean = (v: unknown, max: number) => String(v ?? "").replace(/\u0000/g, "").trim().slice(0, max);
export async function POST(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  if (!site) return NextResponse.json({ error: "Unknown site" }, { status: 400 });
  const b = await req.json().catch(() => ({}));
  const own = await ownerBusinesses(clean(b.token, 200), site.slug);
  const biz = own?.businesses.find((x: { id: number }) => x.id === Number(b.business_id));
  if (!own || !biz) return NextResponse.json({ error: "Your owner link has expired. Ask for a new one." }, { status: 401 });
  await eventSchema();
  if (b.delete) { await pool.query(`DELETE FROM business_happenings WHERE id = $1 AND business_id = $2`, [Number(b.delete), biz.id]); return NextResponse.json({ ok: true }); }
  const title = clean(b.title, 120), day = clean(b.date, 10), time = clean(b.time, 40), desc = clean(b.description, 500);
  if (title.length < 4 || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return NextResponse.json({ error: "Give the event a name and a date." }, { status: 400 });
  const d = new Date(day + "T12:00:00Z"), now = Date.now();
  if (isNaN(+d) || +d < now - 864e5 || +d > now + 60 * 864e5) return NextResponse.json({ error: "Pick a date in the next 60 days." }, { status: 400 });
  if (/https?:|www\./i.test(title + desc)) return NextResponse.json({ error: "Please leave links out; your page already links to your website." }, { status: 400 });
  const { rows: n } = await pool.query(`SELECT count(*)::int n FROM business_happenings WHERE business_id = $1 AND starts_on >= current_date`, [biz.id]);
  if (n[0].n >= 5) return NextResponse.json({ error: "You can have up to 5 upcoming events." }, { status: 400 });
  await pool.query(`INSERT INTO business_happenings (business_id, title, starts_on, time_text, description) VALUES ($1,$2,$3,$4,$5)`, [biz.id, title, day, time || null, desc || null]);
  return NextResponse.json({ ok: true });
}
