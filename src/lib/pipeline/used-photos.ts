import pool from "@/lib/db";

/**
 * Photos (stored hashes, see srcHash) a paper showed in the last `days` days, so a new pick can
 * skip them. Empty set on any error: picking still works, only without the check.
 */
export async function usedPhotos(siteSlug: string, days = 45): Promise<Set<string>> {
  const { rows } = await pool.query<{ h: string }>(
    `SELECT DISTINCT substring(a.featured_image from '-([0-9a-f]{12})-[0-9]+\\.webp$') AS h
       FROM articles a JOIN sites s ON s.id = a.site_id
      WHERE s.slug = $1 AND a.featured_image IS NOT NULL
        AND coalesce(a.published_at, a.created_at) > now() - ($2::int * interval '1 day')`,
    [siteSlug, days]
  ).catch(() => ({ rows: [] as { h: string }[] }));
  return new Set(rows.map((r) => r.h).filter(Boolean));
}
