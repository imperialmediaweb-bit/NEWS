import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { getActiveSite, getSiteByDomain } from "@/config/sites";
import { dirSchema } from "@/lib/directory";
import { esOn } from "@/lib/spanish";

/**
 * The directory pages worth indexing: the hub, statewide categories with 5+
 * listings, towns with 5+, town × category pages with 3+, and business pages
 * that are claimed, described or reviewed. Thin pages stay out (they are
 * noindex anyway).
 */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host) || getActiveSite();
  const base = `https://${site.domain}`;
  const urls: string[] = [`${base}/directory`, `${base}/directory/how-to-get-listed`, `${base}/directory/for-owners`];
  try {
    await dirSchema();
    const { indexSchema } = await import("@/lib/listing-index");
    await indexSchema();
    const [{ rows: cc }, { rows: cats }, { rows: cities }, { rows: biz }] = await Promise.all([
      pool.query(`SELECT city_slug, category, COUNT(*)::int n, COUNT(*) FILTER (WHERE parent_id IS NULL)::int own, COUNT(*) FILTER (WHERE rating_count > 0)::int reviewed FROM businesses WHERE site_slug = $1 AND status = 'active' GROUP BY city_slug, category HAVING COUNT(*) >= 3`, [site.slug]),
      pool.query(`SELECT category FROM businesses WHERE site_slug = $1 AND status = 'active' GROUP BY category HAVING COUNT(*) >= 5`, [site.slug]),
      pool.query(`SELECT city_slug, COUNT(*) FILTER (WHERE hours IS NOT NULL)::int hours FROM businesses WHERE site_slug = $1 AND status = 'active' GROUP BY city_slug HAVING COUNT(*) >= 5`, [site.slug]),
      pool.query(`SELECT slug, (description IS NOT NULL OR auto_summary IS NOT NULL) has_text FROM businesses WHERE site_slug = $1 AND status = 'active' AND (parent_id IS NULL OR (address IS NOT NULL AND own_text)) AND (claimed OR rating_count > 0 OR description IS NOT NULL OR index_ok) LIMIT 30000`, [site.slug]),
    ]);
    for (const c of cats) urls.push(`${base}/directory/category/${c.category}`);
    // theme hubs with at least 10 listings
    const { TOPICS, topicCats } = await import("@/lib/directory-topics");
    const { rows: tc } = await pool.query(`SELECT category, COUNT(*)::int n FROM businesses WHERE site_slug = $1 AND status = 'active' GROUP BY category`, [site.slug]);
    for (const t of TOPICS) if (tc.filter((x: { category: string }) => topicCats(t.group).includes(x.category)).reduce((n: number, x: { n: number }) => n + x.n, 0) >= 10) urls.push(`${base}/directory/topic/${t.slug}`);
    for (const c of cities) urls.push(`${base}/directory/${c.city_slug}`);
    for (const c of cities) if (c.hours >= 5) urls.push(`${base}/directory/${c.city_slug}/open-now`);
    for (const c of cc) urls.push(`${base}/directory/${c.city_slug}/${c.category}`);
    for (const c of cc) if (c.n >= 5 && c.reviewed >= 3) urls.push(`${base}/directory/best/${c.city_slug}/${c.category}`);
    for (const b of biz) urls.push(`${base}/directory/listing/${b.slug}`);
    // coupons: the deals page, each town with a live coupon, each live coupon
    const { rows: dl } = await pool.query(`SELECT d.id, b.city_slug FROM business_deals d JOIN businesses b ON b.id = d.business_id WHERE d.site_slug = $1 AND d.status = 'live' AND d.expires_at >= current_date AND b.status = 'active'`, [site.slug]).catch(() => ({ rows: [] as { id: number; city_slug: string }[] }));
    urls.push(`${base}/directory/deals`);
    for (const c of Array.from(new Set(dl.map((x: { city_slug: string }) => x.city_slug)))) urls.push(`${base}/directory/deals/${c}`);
    for (const x of dl) urls.push(`${base}/directory/coupon/${(x as { id: number }).id}`);
    // Spanish profiles with a translated description
    if (esOn(site.stateAbbr)) for (const b of biz) if (b.has_text) urls.push(`${base}/directory/listing/${b.slug}/es`);
    // Readers' Choice: the state page and each town with a contest
    urls.push(`${base}/readers-choice`);
    for (const c of Array.from(new Set(cc.filter((x: { own: number }) => x.own >= 3).map((x: { city_slug: string }) => x.city_slug)))) urls.push(`${base}/readers-choice/${c}`);
    // each race with at least 5 businesses while voting is open (the page is indexed then)
    const { rcPhase } = await import("@/lib/readers-choice");
    if (rcPhase() === "open") for (const c of cc) if (c.own >= 5) urls.push(`${base}/readers-choice/${c.city_slug}/${c.category}`);
  } catch {
    // busy database: "try again" keeps the list the search engine already has; a short one would drop pages
    return new NextResponse("Temporarily unavailable", { status: 503, headers: { "Retry-After": "300", "Cache-Control": "no-store", "CDN-Cache-Control": "no-store" } });
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.slice(0, 50000).map((u) => `<url><loc>${u}</loc><changefreq>weekly</changefreq></url>`).join("\n")}\n</urlset>`;
  return new NextResponse(xml, { headers: { "Content-Type": "application/xml", "Cache-Control": "public, s-maxage=3600" } });
}
