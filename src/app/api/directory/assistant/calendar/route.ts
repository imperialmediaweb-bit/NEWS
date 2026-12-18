import { NextRequest } from "next/server";
import pool from "@/lib/db";
import { sites } from "@/config/sites";
import { TZ } from "@/config/timezones";
import { aiSchema, bookingsIcs, cleanServices } from "@/lib/ai-assistant";

/** The owner's private calendar feed of assistant bookings (subscribe in Google Calendar, Apple Calendar, Outlook). */
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  await aiSchema();
  const k = (req.nextUrl.searchParams.get("k") || "").slice(0, 64);
  const { rows: bz } = k.length >= 20 ? await pool.query(`SELECT id, name, site_slug, ai_services FROM businesses WHERE ai_feed_key = $1`, [k]) : { rows: [] };
  const b = bz[0];
  if (!b) return new Response("Not found", { status: 404 });
  const tz = TZ[sites[b.site_slug]?.state || ""] || "America/New_York";
  const svcs = cleanServices(b.ai_services);
  const { rows } = await pool.query(`SELECT id, name, email, phone, to_char(day, 'YYYY-MM-DD') AS day, minute, service, note, status FROM assistant_bookings WHERE business_id = $1 AND status <> 'declined' AND day >= current_date - 30 ORDER BY day, minute LIMIT 500`, [b.id]);
  const ics = bookingsIcs(b.name, tz, rows.map((r: { service: string | null }) => ({ ...r, minutes: svcs.find((s) => s.name === r.service)?.minutes || 30 })) as never);
  return new Response(ics, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "no-store" } });
}
