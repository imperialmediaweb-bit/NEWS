import { BUSINESS_GUIDES } from "@/config/business-guides";
import { partnersOf } from "@/lib/deals/partners";
import { siteStories } from "@/lib/related-stories";
import { serviceTownsOf } from "@/config/service-towns";
import { PRESS_INDUSTRIES, LAW_FIRMS_INDUSTRY, dirCategoriesFor, DIR_TOWN_MIN, FIELD_TOWN_LISTED } from "@/config/press-industries";
import { DIR_CATEGORIES } from "@/lib/directory-categories";
import { publishedGuides, publishedTopics } from "@/lib/city-guides";
import { dealsFor } from "@/lib/deals";
import { categoryVariants } from "@/lib/category-data";
import { categoryCounts } from "@/lib/directory";
import { STATE_CITIES, TEAMS } from "@/lib/pipeline/google-news";
import { PLACES } from "@/lib/pipeline/relevance";
import { STATE_FACTS } from "@/config/state-data";
import { countiesOf, citiesOf as citiesWx } from "@/lib/local-data";
import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { getActiveSite, getSiteByDomain } from "@/config/sites";
import { sitemapVerdict } from "@/lib/sitemap-robots";

export const dynamic = "force-dynamic";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

interface SitemapEntry {
  url: string;
  lastModified: Date;
  changeFrequency: string;
  priority: number;
}

/**
 * Main sitemap — multi-tenant aware.
 * Reads the request host so every one of the 50 domains emits ITS OWN URLs.
 */
export async function GET(request: NextRequest) {
  const hostname = request.headers.get("host") || "";
  const refuz = sitemapVerdict(request.headers.get("user-agent") || "", hostname);
  if (refuz) {
    return new NextResponse(null, {
      status: refuz.status,
      headers: {
        "Cache-Control": "no-store",
        "CDN-Cache-Control": "no-store",
        ...(refuz.retryAfter ? { "Retry-After": String(refuz.retryAfter) } : {}),
      },
    });
  }
  const domain = hostname.split(":")[0].replace("www.", "");
  const site = getSiteByDomain(domain) || getActiveSite();
  const baseUrl = `https://${site.domain}`;
  const now = new Date();

  const staticPages: SitemapEntry[] = [
    { url: baseUrl, lastModified: now, changeFrequency: "hourly", priority: 1.0 },
    { url: `${baseUrl}/local-news`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${baseUrl}/us-news`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${baseUrl}/world-news`, lastModified: now, changeFrequency: "hourly", priority: 0.8 },
    { url: `${baseUrl}/politics`, lastModified: now, changeFrequency: "hourly", priority: 0.8 },
    { url: `${baseUrl}/sports`, lastModified: now, changeFrequency: "hourly", priority: 0.8 },
    { url: `${baseUrl}/entertainment`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
    { url: `${baseUrl}/business`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
    { url: `${baseUrl}/technology`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
    { url: `${baseUrl}/gas-prices`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
    { url: `${baseUrl}/things-to-do`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${baseUrl}/live`, lastModified: now, changeFrequency: "always", priority: 0.9 },
    { url: `${baseUrl}/quiz`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    { url: `${baseUrl}/press-release`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/advertise`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/all-50-states`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/guides/get-your-business-in-the-news`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    { url: `${baseUrl}/guides/how-to-write-a-press-release`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    { url: `${baseUrl}/guides/advertise-small-business`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    { url: `${baseUrl}/directory`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    ...(dealsFor(site.slug) ? [{ url: `${baseUrl}/deals`, lastModified: now, changeFrequency: "daily" as const, priority: 0.9 }, { url: `${baseUrl}/coupons`, lastModified: now, changeFrequency: "daily" as const, priority: 0.8 }, { url: `${baseUrl}/worth-it`, lastModified: now, changeFrequency: "daily" as const, priority: 0.7 }, ...partnersOf(site.slug, site.state).map((x) => ({ url: `${baseUrl}/coupons/${x.slug}`, lastModified: now, changeFrequency: "daily" as const, priority: 0.8 }))] : []),
    ...publishedGuides(site.slug).map((g) => ({ url: `${baseUrl}${g.href}`, lastModified: now, changeFrequency: "daily" as const, priority: 0.9 })),
    ...publishedTopics(site.slug).map((t) => ({ url: `${baseUrl}${t.href}`, lastModified: now, changeFrequency: "daily" as const, priority: 0.9 })),
    { url: `${baseUrl}/alerts`, lastModified: now, changeFrequency: "hourly", priority: 0.8 },
    { url: `${baseUrl}/submit`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/opinion`, lastModified: now, changeFrequency: "daily", priority: 0.6 },
    // Hub pages — topic cluster authority pages
    { url: `${baseUrl}/hub/local-news`, lastModified: now, changeFrequency: "hourly", priority: 0.85 },
    { url: `${baseUrl}/hub/us-news`, lastModified: now, changeFrequency: "hourly", priority: 0.85 },
    { url: `${baseUrl}/hub/politics`, lastModified: now, changeFrequency: "hourly", priority: 0.85 },
    { url: `${baseUrl}/hub/crime`, lastModified: now, changeFrequency: "hourly", priority: 0.85 },
    { url: `${baseUrl}/hub/sports`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${baseUrl}/hub/entertainment`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${baseUrl}/hub/celebrity`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${baseUrl}/hub/technology`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${baseUrl}/hub/business`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${baseUrl}/hub/lifestyle`, lastModified: now, changeFrequency: "daily", priority: 0.75 },
    { url: `${baseUrl}/hub/world-news`, lastModified: now, changeFrequency: "daily", priority: 0.75 },
    { url: `${baseUrl}/hub/opinion`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
  ];

  // city, county and team pages: what people search for locally
  const slug = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const cityNames = Array.from(new Set((STATE_CITIES[site.state] || []).concat(PLACES[site.state] || [])));
  const teamNames = (TEAMS[site.state] || STATE_FACTS[site.state]?.teams || []).filter((t) => t.length >= 4);
  const unit = site.state === "Louisiana" ? "parish" : "county";
  // town service pages are noindex until the paper has 3+ recent stories from the town: list only those that aren't
  const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const towns = (await Promise.all(serviceTownsOf(site.state).map(async (c) => ((await siteStories(site.slug, `\\m${esc(c)}\\M`, 30, 10).catch(() => [])).length >= 3 ? c : null)))).filter((c): c is string => !!c);
  // a field of work in a town (/press-release/law-firms/atlanta): only where the town has 3+ stories and 3+ such businesses listed
  // sponsored-article pages by field: only those with 3+ recent stories from the field on this paper
  const sponsoredFields = (await Promise.all([LAW_FIRMS_INDUSTRY, ...PRESS_INDUSTRIES].map(async (i) =>
    ((await siteStories(site.slug, i.storiesPattern, 30, 10).catch(() => [])).length >= 3 ? i : null)))).filter((i): i is typeof LAW_FIRMS_INDUSTRY => !!i);
  const fieldTowns: SitemapEntry[] = [];
  const allCats = DIR_CATEGORIES.map((c) => c.slug);
  for (const c of towns) {
    const counts = await categoryCounts(site.slug, slug(c)).catch(() => ({} as Record<string, number>));
    for (const i of [LAW_FIRMS_INDUSTRY, ...PRESS_INDUSTRIES]) {
      const cats = dirCategoriesFor(i.slug, allCats);
      if (cats.reduce((n, k) => n + (counts[k] || 0), 0) < 3) continue;
      fieldTowns.push({ url: `${baseUrl}/press-release/${i.slug}/${slug(c)}`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.5 });
    }
  }
  // smaller towns of the business guide (20+ businesses): a field page wherever 8+ businesses of the field are listed
  {
    const service = new Set(serviceTownsOf(site.state).map((c) => slug(c)));
    const { rows } = await pool.query<{ city_slug: string; category: string; n: number }>(
      `SELECT city_slug, category, COUNT(*)::int n FROM businesses WHERE site_slug = $1 AND status = 'active' AND city_slug IS NOT NULL GROUP BY city_slug, category`, [site.slug]).catch(() => ({ rows: [] as { city_slug: string; category: string; n: number }[] }));
    const byTown = new Map<string, Record<string, number>>();
    for (const r of rows) { const m = byTown.get(r.city_slug) || {}; m[r.category] = r.n; byTown.set(r.city_slug, m); }
    for (const [town, counts] of Array.from(byTown)) {
      if (service.has(town) || !/^[a-z0-9-]{2,60}$/.test(town) || Object.values(counts).reduce((a, b) => a + b, 0) < DIR_TOWN_MIN) continue;
      for (const i of [LAW_FIRMS_INDUSTRY, ...PRESS_INDUSTRIES]) {
        const cats = dirCategoriesFor(i.slug, allCats);
        if (!cats.length || cats.reduce((n, k) => n + (counts[k] || 0), 0) < FIELD_TOWN_LISTED) continue;
        fieldTowns.push({ url: `${baseUrl}/press-release/${i.slug}/${town}`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.4 });
      }
    }
  }
  const topicPages: SitemapEntry[] = [
    ...citiesWx(site.state).map(([c]) => ({ url: `${baseUrl}/weather/${slug(c)}`, lastModified: now, changeFrequency: "hourly" as const, priority: 0.75 })),
    { url: `${baseUrl}/press-release/law-firms`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.6 },
    { url: `${baseUrl}/sponsored-posts`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.6 },
    { url: `${baseUrl}/promote`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.6 },
    { url: `${baseUrl}/directory/join`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.7 },
    { url: `${baseUrl}/press-release-cost`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.6 },
    ...["press-release-distribution", "obituary-cost", "business-listing-cost"].map((t) => ({ url: `${baseUrl}/compare/${t}`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.7 })),
    { url: `${baseUrl}/get-recommended-by-chatgpt`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.7 },
    { url: `${baseUrl}/agency-plans`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.5 },
    ...towns.map((c) => ({ url: `${baseUrl}/place-an-obituary/${slug(c)}`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.5 })),
    ...towns.map((c) => ({ url: `${baseUrl}/advertise/${slug(c)}`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.5 })),
    ...PRESS_INDUSTRIES.map((i) => ({ url: `${baseUrl}/press-release/${i.slug}`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...sponsoredFields.map((i) => ({ url: `${baseUrl}/sponsored-posts/${i.slug}`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...towns.map((c) => ({ url: `${baseUrl}/press-release/${slug(c)}`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.5 })),
    ...fieldTowns,
    ...cityNames.map((c) => ({ url: `${baseUrl}/city/${slug(c)}`, lastModified: now, changeFrequency: "daily" as const, priority: 0.8 })),
    ...(STATE_FACTS[site.state]?.counties || countiesOf(site.state).slice(0, 10)).map((c) => ({ url: `${baseUrl}/county/${slug(`${c} ${unit}`)}`, lastModified: now, changeFrequency: "daily" as const, priority: 0.7 })),
    ...teamNames.map((t) => ({ url: `${baseUrl}/team/${slug(t)}`, lastModified: now, changeFrequency: "daily" as const, priority: 0.75 })),
  ];

  // pages only some states have
  const special: Record<string, string[]> = { AK: ["/aurora-forecast", "/snow-report"], NV: ["/las-vegas-shows", "/snow-report"], LA: ["/mardi-gras"] };
  for (const ab of ["AZ", "CA", "CO", "ID", "MT", "NM", "OR", "UT", "WA", "WY", "SD"]) (special[ab] ||= []).push("/snow-report");
  for (const ab of ["ND", "MN", "ME", "MT", "WA", "ID", "WI", "MI", "VT", "NH", "SD", "NY", "OR", "WY", "IA", "MA"]) (special[ab] ||= []).push("/aurora-forecast");
  for (const ab of ["FL", "LA", "TX", "NC", "SC", "GA", "AL", "MS", "HI"]) (special[ab] ||= []).push("/hurricane-tracker");
  for (const ab of ["CA", "AK", "NV", "WA", "OR", "UT", "HI", "ID", "MT", "WY", "OK", "TX", "NM", "AZ"]) (special[ab] ||= []).push("/earthquakes");
  for (const ab of ["CA", "OR", "WA", "AZ", "CO", "ID", "MT", "NM", "NV", "UT", "WY", "TX", "OK", "AK"]) (special[ab] ||= []).push("/wildfires");
  for (const ab of ["HI"]) (special[ab] ||= []).push("/surf-report");
  for (const ab of ["NY"]) (special[ab] ||= []).push("/subway-status");
  for (const ab of ["OK", "KS", "NE", "TX", "IA", "MO", "AR", "AL", "MS", "TN", "KY", "IL", "IN", "MN", "SD", "ND", "LA", "GA"]) (special[ab] ||= []).push("/tornado-reports");
  for (const ab of ["TX", "GA", "FL", "OH", "PA", "AL", "LA", "CA", "MS", "OK"]) (special[ab] ||= []).push("/high-school-football");
  for (const ab of ["KY"]) (special[ab] ||= []).push("/kentucky-derby");
  for (const ab of ["TN"]) (special[ab] ||= []).push("/nashville-concerts");
  for (const ab of ["VT", "ME", "NH", "NY", "MA", "CT"]) (special[ab] ||= []).push("/fall-foliage");
  for (const ab of ["MN", "WI", "MI", "ND", "ME", "VT", "NH", "NY"]) (special[ab] ||= []).push("/ice-fishing");
  for (const ab of ["IA", "NE", "KS", "IL", "IN", "MN", "ND", "SD", "MO", "OH"]) (special[ab] ||= []).push("/crop-report");
  for (const ab of ["MT", "WY", "UT", "AZ", "CO", "CA", "WA"]) (special[ab] ||= []).push("/national-park-roads");
  for (const ab of ["AZ", "NV", "TX", "CA", "NM", "FL"]) (special[ab] ||= []).push("/heat-index");
  if (BUSINESS_GUIDES[site.stateAbbr]) (special[site.stateAbbr] ||= []).push("/business-license");
  const specialPages: SitemapEntry[] = (special[site.stateAbbr] || []).map((p) => ({ url: `${baseUrl}${p}`, lastModified: now, changeFrequency: "daily" as const, priority: 0.8 }));

  let entries: SitemapEntry[] = staticPages.concat(topicPages, specialPages);

  try {
    const { rows: siteRows } = await pool.query("SELECT id FROM sites WHERE slug = $1", [site.slug]);
    if (siteRows.length > 0) {
      const siteId = siteRows[0].id;
      // 10k most recent articles. Building 49k URLs meant a ~10MB string in
      // memory on every crawler hit (RAM spikes) plus a large response body.
      // Sites currently have only ~1k pages actually indexed, so deeper
      // coverage buys nothing while costing memory and egress.
      await (await import("@/lib/pipeline/publisher")).ensureSourceCount();
      const { rows: articles } = await pool.query(
        "SELECT slug, category, published_at FROM articles WHERE site_id = $1 ORDER BY published_at DESC LIMIT 10000",
        [siteId]
      );
      const articlePages: SitemapEntry[] = articles.filter((row: Record<string, unknown>) => /^[a-z0-9-]+$/i.test(String(row.slug))).map((row: Record<string, unknown>) => ({
        url: `${baseUrl}/${row.category}/${row.slug}`,
        lastModified: new Date(row.published_at as string),
        changeFrequency: "weekly",
        priority: 0.6,
      }));
      // a section without a single story answers 404: leave it out until it has one
      const { rows: used } = await pool.query<{ category: string }>("SELECT DISTINCT category FROM articles WHERE site_id = $1", [siteId]);
      const has = new Set(used.map((r) => r.category));
      const empty = new Set(["local-news", "us-news", "world-news", "politics", "sports", "entertainment", "business", "technology"]
        .filter((c) => !categoryVariants(c).some((v) => has.has(v))).map((c) => `${baseUrl}/${c}`));
      entries = [...entries.filter((e) => !empty.has(e.url)), ...articlePages];
    }
  } catch {
    // busy database: "try again" keeps the list the search engine already has; a short one would drop pages
    return new NextResponse("Temporarily unavailable", { status: 503, headers: { "Retry-After": "300", "Cache-Control": "no-store", "CDN-Cache-Control": "no-store" } });
  }

  const urls = entries
    .map(
      (e) => `  <url>
    <loc>${escapeXml(e.url)}</loc>
    <lastmod>${e.lastModified.toISOString()}</lastmod>
    <changefreq>${e.changeFrequency}</changefreq>
    <priority>${e.priority.toFixed(1)}</priority>
  </url>`
    )
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`;

  return new NextResponse(xml, {
    headers: {
      "Content-Type": "application/xml",
      "Cache-Control": "public, max-age=900, s-maxage=86400, stale-while-revalidate=604800",
      "CDN-Cache-Control": "public, max-age=21600",
    },
  });
}
