import pool from "@/lib/db";
import { catBySlug } from "@/lib/directory-categories";
import { guideFor, pageFor } from "@/lib/city-guides";

/**
 * A story about a town gets one useful link into that town's business guide:
 * the field the story is about ("water main break" -> plumbers) when we rank
 * at least 5 of them there, otherwise the town's whole guide. Cheap: one
 * grouped count per article view.
 */
const TOPICS: [string, RegExp][] = [
  ["plumbers", /\b(water main|pipes?|flood(?:ing|ed)?|leak|sewer|boil[- ]water)\b/i],
  ["roofers", /\b(hail|tornado|roofs?|storm damage|high winds?)\b/i],
  ["hvac", /\b(heat wave|freez(?:e|ing)|heating|air[- ]condition\w*|cold snap)\b/i],
  ["electricians", /\b(power outage|outages?|electrical|blackout)\b/i],
  ["auto-repair", /\b(crash|collision|vehicles?|traffic|highway|pileup|car)\b/i],
  ["lawyers", /\b(court|lawsuit|sued|attorney|charged|indicted|sentenc\w+|trial)\b/i],
  ["doctors", /\b(hospital|health|clinic|flu|virus|medical|patients?)\b/i],
  ["dentists", /\b(dental|dentist|teeth)\b/i],
  ["veterinarians", /\b(pets?|dogs?|cats?|animal shelter|veterinar\w+)\b/i],
  ["real-estate-agents", /\b(home sales|housing market|real estate|mortgage|home prices)\b/i],
  ["insurance-agents", /\b(insurance|premiums?)\b/i],
  ["accountants", /\b(tax(?:es)?|irs|refunds?)\b/i],
  ["restaurants", /\b(restaurants?|dining|chef|menu|food truck|eatery)\b/i],
  ["coffee-shops", /\b(coffee|caf[eé])\b/i],
  ["bars", /\b(bar|pub|beer|brewer\w*|nightlife)\b/i],
  ["event-venues", /\b(wedding|festival|concert|gala|event venue)\b/i],
  ["hotels", /\b(tourism|tourists?|visitors|hotels?)\b/i],
  ["clothing-stores", /\b(black friday|holiday shopping|retail\w*|shoppers?)\b/i],
  ["gyms", /\b(fitness|gym|marathon|workout)\b/i],
  ["landscapers", /\b(trees?|lawns?|yard|landscap\w+|drought)\b/i],
  ["contractors", /\b(construction|renovat\w+|remodel\w*|builders?)\b/i],
];

// the towns each paper's directory knows (with 20+ businesses), cached for an hour
const townCache = new Map<string, { at: number; towns: { name: string; slug: string }[] }>();
async function townsOf(siteSlug: string) {
  const hit = townCache.get(siteSlug);
  if (hit && Date.now() - hit.at < 3600_000) return hit.towns;
  const { rows } = await pool.query(`SELECT city, city_slug, COUNT(*) n FROM businesses WHERE site_slug = $1 AND status = 'active' GROUP BY city, city_slug HAVING COUNT(*) >= 20 ORDER BY COUNT(*) DESC LIMIT 600`, [siteSlug]).catch(() => ({ rows: [] }));
  const towns = rows.filter((r: { city: string }) => r.city && r.city.length >= 4).map((r: { city: string; city_slug: string }) => ({ name: r.city, slug: r.city_slug }))
    .sort((a: { name: string }, b: { name: string }) => b.name.length - a.name.length);
  townCache.set(siteSlug, { at: Date.now(), towns });
  return towns;
}

export async function directoryLinkBox(siteSlug: string, place: string | null, title: string, content: string, cityLabel: string): Promise<string> {
  if (place && / (county|parish)$/i.test(place)) place = null;
  if (!place) {
    // any town of the directory named in the headline ("Tyler police...", "Waco restaurant...")
    const towns = await townsOf(siteSlug);
    const t = title.toLowerCase();
    const hit = towns.find((x) => new RegExp(`(^|[^a-z])${x.name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`).test(t) && !new RegExp(`${x.name.toLowerCase()} (county|parish|christian|university|college|high school|isd)`).test(t));
    if (!hit) return "";
    place = hit.slug; cityLabel = hit.name;
  }
  const citySlug = place.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const rate = await rateBox(siteSlug, citySlug, title, content);
  const { rows } = await pool.query(`SELECT category, COUNT(*)::int n FROM businesses WHERE site_slug = $1 AND city_slug = $2 AND status = 'active' GROUP BY category`, [siteSlug, citySlug]).catch(() => ({ rows: [] }));
  if (!rows.length) return rate;
  const counts = Object.fromEntries(rows.map((r: { category: string; n: number }) => [r.category, r.n]));
  const total = rows.reduce((a: number, r: { n: number }) => a + r.n, 0);
  if (total < 5) return rate;
  const text = `${title} ${content.replace(/<[^>]+>/g, " ").slice(0, 2500)}`;
  let best: string | null = null, hits = 0;
  for (const [cat, re] of TOPICS) {
    if ((counts[cat] || 0) < 5) continue;
    const n = (text.match(new RegExp(re.source, "gi")) || []).length + (re.test(title) ? 2 : 0);
    if (n > hits) { best = cat; hits = n; }
  }
  const e = (x: string) => x.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  if (best) {
    const c = catBySlug(best)!;
    return rate + `\n<aside class="pr-offer"><b>Need ${e(c.one.startsWith("a") || c.one.startsWith("e") || c.one.startsWith("i") || c.one.startsWith("o") || c.one.startsWith("u") ? "an" : "a")} ${e(c.one)} in ${e(cityLabel)}?</b> See the <a href="/directory/best/${citySlug}/${best}">top ${e(c.name.toLowerCase())} in ${e(cityLabel)}</a> with phone and hours, or <a href="/directory/${citySlug}/${best}">get free quotes</a>.</aside>`;
  }
  return rate + `\n<aside class="pr-offer"><b>Living in ${e(cityLabel)}?</b> The <a href="/directory/${citySlug}">${e(cityLabel)} Business Guide</a> lists ${total.toLocaleString("en-US")} local businesses with phone numbers, hours and reader reviews.</aside>`;
}


/**
 * A business of the guide named in the story's headline or opening (in the story's town):
 * "Know X? Rate it" with five stars, so readers of the news leave reviews where they count.
 */
async function rateBox(siteSlug: string, citySlug: string, title: string, content: string): Promise<string> {
  const text = `${title} ${content.replace(/<[^>]+>/g, " ").slice(0, 700)}`.toLowerCase();
  const { rows } = await pool.query(
    `SELECT name, slug, rating_sum, rating_count FROM businesses
      WHERE site_slug = $1 AND city_slug = $2 AND status = 'active' AND length(name) >= 8
        AND position(lower(name) in $3) > 0
      ORDER BY length(name) DESC LIMIT 2`, [siteSlug, citySlug, text]).catch(() => ({ rows: [] as Array<{ name: string; slug: string; rating_sum: number; rating_count: number }> }));
  if (!rows.length) return "";
  const e = (x: string) => x.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return rows.map((b: { name: string; slug: string; rating_sum: number; rating_count: number }) => {
    const stars = [1, 2, 3, 4, 5].map((n) => `<a href="/directory/listing/${b.slug}?rate=${n}&utm_source=article_rate#review" style="text-decoration:none;font-size:22px;color:#f5b301" aria-label="${n} star${n > 1 ? "s" : ""}">★</a>`).join("");
    const now = b.rating_count ? ` Rated ${(b.rating_sum / b.rating_count).toFixed(1)} by ${b.rating_count} reader${b.rating_count === 1 ? "" : "s"}.` : " Be the first to review it.";
    return `\n<aside class="pr-offer"><b>Know ${e(b.name)}?</b> Rate it: ${stars}<br><span style="font-size:14px">Your review helps your neighbors.${now} <a href="/directory/listing/${b.slug}">See its page</a></span></aside>`;
  }).join("");
}

/**
 * A story about a town with a city guide gets one link into it: the page the headline is about
 * (Gasparilla, the airport, manatees...), or the guide itself. After bad news only the guide itself is offered.
 */
export function guideLinkBox(siteSlug: string, place: string | null, title: string): string {
  const named = /\b(tampa)\b/i.exec(title)?.[1] || (/\b(gasparilla|ybor city)\b/i.test(title) ? "tampa" : "");
  const g = guideFor(siteSlug, (place || named).toLowerCase().replace(/[^a-z0-9]+/g, "-"));
  if (!g?.published) return "";
  const grim = /\b(kill\w*|dead|dies|died|death|shoot\w*|shot|stab\w*|murder\w*|homicide|crash\w*|drown\w*|assault\w*|arrest\w*|charged|rape\w*|victim\w*|missing|fatal\w*|hurricane|evacuat\w*)\b/i.test(title);
  const p = grim ? null : pageFor(g, title), e = (x: string) => x.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return p && !["adults", "indoor"].includes(p.slug)
    ? `\n<aside class="pr-offer"><b>${e(p.label)}:</b> ${e(p.about)}. <a href="/guide/${g.slug}/${p.slug}">Open the page in the ${e(g.name)} Express Guide ›</a></aside>`
    : `\n<aside class="pr-offer"><b>${e(g.name)} Express Guide:</b> transport, parking, city hall and emergency numbers, and what is on. <a href="/guide/${g.slug}">Open the guide ›</a></aside>`;
}
