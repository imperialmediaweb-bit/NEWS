import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { sites } from "@/config/sites";
import { findImage } from "@/lib/pipeline/images";
import { storeImage, srcHash } from "@/lib/pipeline/image-store";
import { usedPhotos } from "@/lib/pipeline/used-photos";

/**
 * Re-pick the photo of published stories that got an archive picture from
 * Openverse (public-domain-mark photos, Library of Congress, National
 * Archives, Lewis Hine...). GET ?dry=1 lists them; without dry it fixes up to
 * `limit` per call (default 40), newest first.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 300;
const BAD = `(library of congress|national archives|hine|smithsonian|internet archive|nypl|new york public library|gage skidmore|the white house)`;

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const token = p.get("key") || req.headers.get("authorization")?.replace("Bearer ", "");
  if (!process.env.CRON_SECRET || token !== process.env.CRON_SECRET) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const limit = Math.min(Number(p.get("limit") || 40), 200);
  // ?dupes=1: stories of the last 30 days on the same paper that share one photo (same source, same
  // stored hash); the oldest keeps it, the others get a new pick
  const dupes = p.get("dupes") === "1";
  // ?expired=1: stories still pointing at a Pixabay /get/ link more than a day old (those links
  // expire after about 24 hours, so the photo no longer shows); they get a new pick stored on R2
  const expired = p.get("expired") === "1";
  const { rows } = expired ? await pool.query(
    `SELECT a.id, a.title, a.category, s.slug AS site, a.image_credit FROM articles a JOIN sites s ON s.id = a.site_id
      WHERE a.featured_image LIKE '%pixabay.com/get/%' AND coalesce(a.published_at, a.created_at) < now() - interval '20 hours'
      ORDER BY a.published_at DESC NULLS LAST LIMIT $1`,
    [p.get("dry") ? 5000 : limit]) : dupes ? await pool.query(
    `WITH x AS (
       SELECT a.id, a.title, a.category, s.slug AS site, a.image_credit, a.published_at,
              substring(a.featured_image from '-([0-9a-f]{8,})-[0-9]+\\.webp$') AS h, a.site_id
         FROM articles a JOIN sites s ON s.id = a.site_id
        WHERE coalesce(a.published_at, a.created_at, now()) > now() - ($2::int * interval '1 day') AND a.featured_image IS NOT NULL)
     SELECT id, title, category, site, image_credit FROM (
       SELECT x.*, row_number() OVER (PARTITION BY site_id, h ORDER BY published_at) AS rn FROM x WHERE h IS NOT NULL) y
      WHERE rn > 1 ORDER BY published_at DESC NULLS LAST LIMIT $1`,
    [p.get("dry") ? 5000 : limit, Number(p.get("days") || 30)]) : await pool.query(
    `SELECT a.id, a.title, a.category, s.slug AS site, a.image_credit FROM articles a JOIN sites s ON s.id = a.site_id
      WHERE a.image_credit ~* $1 OR (a.image_credit ILIKE '%Public domain%' AND a.image_credit ~* '(Wikimedia|Flickr)')
      ORDER BY a.published_at DESC LIMIT $2`,
    [BAD, p.get("dry") ? 500 : limit]
  );
  if (p.get("dry") && dupes) {
    const per: Record<string, number> = {};
    for (const r of rows) per[r.site] = (per[r.site] || 0) + 1;
    return NextResponse.json({ found: rows.length, perSite: per });
  }
  if (p.get("dry")) return NextResponse.json({ found: rows.length, sample: rows.slice(0, 15).map((r) => [r.site, r.title, r.image_credit]) });
  const done: Array<[number, string, string | null]> = [];
  // each paper's photos in use; a new pick skips them and joins the set, so fixes don't create new pairs
  const used = new Map<string, Set<string>>();
  for (const r of rows) {
    const state = sites[r.site]?.state;
    if (!used.has(r.site)) used.set(r.site, await usedPhotos(r.site));
    const avoid = used.get(r.site)!;
    const img = await findImage(r.title, r.category, { title: r.title, state, avoid }).catch(() => null);
    if (img?.url) avoid.add(srcHash(img.url));
    if (!img?.url) { done.push([r.id, r.title, null]); continue; }
    const stored = await storeImage(img.url, r.title).catch(() => null);
    // an expired link replaced by another short-lived one would break again tomorrow
    if (expired && !stored) { done.push([r.id, r.title, null]); continue; }
    await pool.query(`UPDATE articles SET featured_image = $2, image_credit = $3 WHERE id = $1`, [r.id, stored || img.url, img.credit || null]);
    done.push([r.id, r.title, img.credit || ""]);
  }
  return NextResponse.json({ fixed: done.filter((d) => d[2] !== null).length, failed: done.filter((d) => d[2] === null).length, done: done.slice(0, 20) });
}
