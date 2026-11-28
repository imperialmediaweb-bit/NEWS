import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";

/**
 * Visits of one paper in a time window, with where each visitor came from:
 * GET ?site=missouri-express&from=2026-11-28T16:00Z&to=2026-11-28T17:05Z[&path=press] (admin key).
 * Visitors are grouped by an anonymous hash so one person's pages read in order.
 */
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const key = q.get("key") || req.headers.get("authorization")?.replace("Bearer ", "");
  if (!process.env.CRON_SECRET || key !== process.env.CRON_SECRET) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const from = new Date(q.get("from") || Date.now() - 3600_000), to = new Date(q.get("to") || Date.now());
  const { rows } = await pool.query(
    `SELECT pv.created_at AS at, pv.path, coalesce(nullif(pv.referrer, ''), 'direct') AS ref, left(pv.ip_hash, 6) AS who, pv.is_bot
       FROM page_views pv JOIN sites s ON s.id = pv.site_id
      WHERE s.slug = $1 AND pv.created_at BETWEEN $2 AND $3 AND ($4 = '' OR pv.path ILIKE '%' || $4 || '%')
      ORDER BY pv.created_at LIMIT 500`,
    [q.get("site") || "", from, to, q.get("path") || ""]);
  return NextResponse.json({ count: rows.length, visits: rows });
}
