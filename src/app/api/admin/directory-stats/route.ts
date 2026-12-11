import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";

/** How the business guide grows: listings added by owners and claims, last 1/7/30 days, per paper. Bearer CRON_SECRET. */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const one = async (sql: string) => (await pool.query(sql)).rows[0];
  const totals = await one(`SELECT COUNT(*)::int all_listings,
      COUNT(*) FILTER (WHERE source = 'owner')::int added_by_owners,
      COUNT(*) FILTER (WHERE claimed)::int claimed,
      COUNT(*) FILTER (WHERE source = 'owner' AND created_at > now() - interval '1 day')::int added_1d,
      COUNT(*) FILTER (WHERE source = 'owner' AND created_at > now() - interval '7 days')::int added_7d,
      COUNT(*) FILTER (WHERE source = 'owner' AND created_at > now() - interval '30 days')::int added_30d
    FROM businesses WHERE status <> 'hidden'`);
  const { rows: perSite } = await pool.query(`SELECT site_slug, COUNT(*)::int n FROM businesses WHERE source = 'owner' AND created_at > now() - interval '7 days' GROUP BY 1 ORDER BY 2 DESC LIMIT 15`);
  const { rows: recent } = await pool.query(`SELECT name, city, site_slug, category, created_at FROM businesses WHERE source = 'owner' ORDER BY created_at DESC LIMIT 15`);
  return NextResponse.json({ totals, perSite7d: perSite, recent });
}
