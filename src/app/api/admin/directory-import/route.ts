import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { dirSchema, queueImports, importTick } from "@/lib/directory";

/**
 * Queue OpenStreetMap imports: GET ?states=TX,FL,CA (worked through one state
 * at a time by the cron, resuming after redeploys). GET without states: progress.
 */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("key") || req.headers.get("authorization")?.replace("Bearer ", "");
  if (!process.env.CRON_SECRET || token !== process.env.CRON_SECRET) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await dirSchema();
  // ?welcome=<business slug>&site=<site slug>: (re)send the owner welcome email
  const welcome = req.nextUrl.searchParams.get("welcome");
  if (welcome) {
    const { sendOwnerWelcome } = await import("@/lib/directory-owner");
    const { rows: w } = await pool.query(`SELECT id, site_slug FROM businesses WHERE slug = $1 AND site_slug = $2`, [welcome, req.nextUrl.searchParams.get("site") || ""]);
    return NextResponse.json({ sent: w[0] ? await sendOwnerWelcome(w[0].site_slug, w[0].id) : false });
  }
  // ?pause=<hours>: no import starts or retries until then (the map servers blocked us); ?resume=1 ends it
  const pause = Number(req.nextUrl.searchParams.get("pause") || 0);
  if (pause > 0) {
    await pool.query(`INSERT INTO directory_imports (state, status, finished_at) VALUES ('ZZ', 'paused', now() + ($1 || ' hours')::interval)
      ON CONFLICT (state) DO UPDATE SET status = 'paused', finished_at = now() + ($1 || ' hours')::interval`, [String(Math.min(pause, 168))]);
    return NextResponse.json({ paused_until: (await pool.query(`SELECT finished_at FROM directory_imports WHERE state = 'ZZ'`)).rows[0]?.finished_at });
  }
  if (req.nextUrl.searchParams.get("resume") === "1") {
    await pool.query(`DELETE FROM directory_imports WHERE state = 'ZZ'`);
    return NextResponse.json({ resumed: true, started: await importTick() });
  }
  const list = (req.nextUrl.searchParams.get("states") || req.nextUrl.searchParams.get("state") || "").toUpperCase().split(",").map((s) => s.trim()).filter((s) => /^[A-Z]{2}$/.test(s));
  if (list.length) {
    await queueImports(list);
    return NextResponse.json({ queued: list, started: await importTick() });
  }
  const { rows } = await pool.query(`SELECT * FROM directory_imports ORDER BY started_at DESC`);
  const { rows: tot } = await pool.query(`SELECT site_slug, COUNT(*)::int n FROM businesses GROUP BY site_slug ORDER BY n DESC`);
  return NextResponse.json({ imports: rows, totals: tot });
}
