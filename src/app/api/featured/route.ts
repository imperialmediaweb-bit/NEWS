import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSiteByDomain } from "@/config/sites";
import { ensurePaidTable } from "@/lib/paid";

/** The paid story in this site's top banner right now, if any (see rotation below). */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  if (!site) return NextResponse.json({ featured: null });
  await ensurePaidTable();
  // In rotation in the top banner: Featured sponsored stories and Spotlight+Homepage (7 days),
  // press releases on one paper (3 days), and releases published on all 49 papers (7 days on each).
  const { rows } = await pool.query(
    `SELECT * FROM (
       SELECT title, business, photo_url, article_slug FROM paid_orders
        WHERE site_slug = $1 AND product IN ('featured', 'spotlight_home', 'spotlight_bundle') AND status = 'published' AND published_at > now() - interval '7 days'
       UNION ALL
       SELECT title, business, photo_url, article_slug FROM paid_orders
        WHERE site_slug = $1 AND product = 'press_release' AND status = 'published' AND article_slug IS NOT NULL
          AND published_at > now() - interval '3 days' AND COALESCE(source_info, '') NOT LIKE '%:all50'
       UNION ALL
       SELECT a.title, NULL, NULLIF(a.featured_image, ''), a.category || '/' || a.slug FROM order_placements p
         JOIN articles a ON a.id = p.article_id
        WHERE p.site_slug = $1 AND p.placed_at > now() - interval '7 days'
          AND (SELECT count(*) FROM order_placements q WHERE q.order_id = p.order_id) >= 40
     ) x ORDER BY random() LIMIT 1`,
    [site.slug]
  ).catch(() => ({ rows: [] as { title: string }[] }));
  return NextResponse.json({ featured: rows[0] || null }, { headers: { "Cache-Control": "public, s-maxage=300" } });
}
