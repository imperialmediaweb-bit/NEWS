import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { FB_GRAPH } from "@/lib/facebook";

/**
 * Read-only: for every connected Page, ask Facebook whether the saved Page
 * token still works and whether the Page is published. Posts nothing.
 *   GET /api/admin/fb-pages-check (Bearer CRON_SECRET)
 */
export const dynamic = "force-dynamic";
export const maxDuration = 120;
export async function GET(req: NextRequest) {
  const key = req.nextUrl.searchParams.get("key") || req.headers.get("authorization")?.replace("Bearer ", "");
  if (!process.env.CRON_SECRET || key !== process.env.CRON_SECRET) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { rows } = await pool.query(`SELECT * FROM facebook_pages ORDER BY page_name`).catch(() => ({ rows: [] as Record<string, string>[] }));
  const out = [];
  for (const p of rows) {
    const r = await fetch(`${FB_GRAPH}/${p.page_id}?fields=name,is_published,followers_count,fan_count&access_token=${encodeURIComponent(p.access_token)}`, { signal: AbortSignal.timeout(15000) })
      .then((x) => x.json()).catch((e) => ({ error: { message: String(e) } }));
    out.push({ page: p.page_name, site: p.site_slug, branded: p.branded_at ? { at: p.branded_at, ok: p.branding_ok, result: String(p.branding_result || "").slice(0, 300) } : undefined, ok: !r.error, published: r.is_published ?? null, followers: r.followers_count ?? r.fan_count ?? null, error: r.error ? String(r.error.message).slice(0, 160) : undefined });
  }
  return NextResponse.json({ pages: out.length, working: out.filter((x) => x.ok && x.published !== false).length, results: out });
}
