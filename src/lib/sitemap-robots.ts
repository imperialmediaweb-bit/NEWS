/**
 * 29.12.2026 (owner: "da"): the middleware does not run on /sitemap.xml, so
 * the crawler rules are repeated here. Each sitemap is ~2.5 MB and Exa and
 * Epochal fetched it every few minutes on all 50 sites (3.3 GB in 17 hours).
 *
 * Epochal-Search is blocked everywhere: 403. ExaSearchBot stays allowed, but
 * gets a site's sitemap once per SITEMAP_EXA_HOURS (24) per server, then 429.
 * Off: SITEMAP_ROBOTS=0.
 */
const seen = new Map<string, number>();

export function sitemapVerdict(
  ua: string,
  host: string,
  now: number = Date.now()
): { status: 403 | 429; retryAfter?: number } | null {
  if (process.env.SITEMAP_ROBOTS === "0") return null;
  if (/Epochal-Search/i.test(ua)) return { status: 403 };
  if (!/ExaSearchBot/i.test(ua)) return null;
  const hours = Number(process.env.SITEMAP_EXA_HOURS || 24);
  const last = seen.get(host);
  if (last !== undefined && now - last < hours * 3_600_000) {
    return { status: 429, retryAfter: Math.ceil((last + hours * 3_600_000 - now) / 1000) };
  }
  seen.set(host, now);
  return null;
}
