import pool from "@/lib/db";

/**
 * Views of each business page in the last 30 days, one count per paper kept for an hour. The town
 * pages used to run this over all page views on every request, which took up to 35 seconds.
 */
type Views = Map<string, number>;
const kept = new Map<string, { at: number; views: Views; running: Promise<Views> | null }>();
const HOUR = 3_600_000;

async function count(site: string): Promise<Views> {
  const { rows } = await pool.query<{ path: string; n: number }>(
    `SELECT pv.path, count(*)::int n FROM page_views pv
      WHERE pv.site_id = (SELECT id FROM sites WHERE slug = $1 LIMIT 1)
        AND pv.created_at > now() - interval '30 days' AND pv.path LIKE '/directory/listing/%'
      GROUP BY pv.path`, [site]);
  return new Map(rows.map((r) => [r.path.slice("/directory/listing/".length), r.n]));
}

/** The last count, refreshed in the background; waits at most 2.5 s when there is none yet. */
async function listingViews(site: string): Promise<Views> {
  const k = kept.get(site) || { at: 0, views: new Map() as Views, running: null };
  kept.set(site, k);
  if (Date.now() - k.at > HOUR && !k.running) {
    k.running = count(site).then((v) => { k.views = v; k.at = Date.now(); return v; })
      .catch(() => { k.at = Date.now() - HOUR + 300_000; return k.views; }) // busy database: try again in 5 minutes
      .finally(() => { k.running = null; });
  }
  if (k.views.size || !k.running) return k.views;
  return Promise.race([k.running, new Promise<Views>((r) => setTimeout(() => r(k.views), 2500))]);
}

/** The most viewed businesses of one town. */
export async function trendingIn(site: string, city: string, limit = 4) {
  const views = await listingViews(site);
  if (!views.size) return [];
  const { rows } = await pool.query(`SELECT slug FROM businesses WHERE site_slug = $1 AND city_slug = $2 AND status = 'active'`, [site, city]);
  const top = rows.map((r: { slug: string }) => ({ slug: r.slug, n: views.get(r.slug) || 0 })).filter((r) => r.n > 0).sort((a, b) => b.n - a.n).slice(0, limit);
  if (!top.length) return [];
  const { rows: full } = await pool.query(`SELECT * FROM businesses WHERE site_slug = $1 AND slug = ANY($2) AND status = 'active'`, [site, top.map((t) => t.slug)]);
  return top.map((t) => { const b = full.find((x: { slug: string }) => x.slug === t.slug); return b ? { ...b, views: t.n } : null; }).filter(Boolean);
}
