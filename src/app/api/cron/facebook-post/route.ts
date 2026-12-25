import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { ensureSchema, rolloutNextPage, postArticleToFacebookPage, postToPage, postPhotoToPage, ArticleForFb } from "@/lib/facebook";
import { brandNextPage } from "@/lib/fb-branding";
import { catBySlug } from "@/lib/directory-categories";
import { sites } from "@/config/sites";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

interface PageRow {
  page_id: string;
  page_name: string;
  site_slug: string;
  access_token: string;
}

// Words that trigger Facebook content moderation — skip these articles
/**
 * Posts per newspaper per day. The owner's figure.
 *
 * One of these Pages has already been restricted by Facebook, cause unknown.
 * Until that is understood, the safe direction for every number here is
 * downward: a quiet page is recoverable, a banned one is not.
 */
// 0 means off. The earlier `|| 10` turned an explicit 0 back into 10, so
// the switch that was meant to stop posting after Meta suspended Pages for
// "inauthentic behavior" did nothing, and the job kept hitting dead tokens
// 100 times a day.
// At most two a day per paper, six hours apart: a local paper's pace. The earlier ten a day,
// every two minutes across a dozen new Pages, is what Meta read as a spam network.
const DAY_CAP = 2;
const MIN_GAP_HOURS = 6;
const MAX_PER_DAY = (() => {
  const raw = process.env.FB_MAX_PER_DAY;
  if (raw === undefined || raw === "") return DAY_CAP;
  const n = parseInt(raw, 10);
  return Number.isFinite(n) && n >= 0 ? Math.min(n, DAY_CAP) : DAY_CAP;
})();

/**
 * Stop posting to a page that keeps failing.
 *
 * When Facebook restricts a Page its API starts refusing, and without this
 * the cron would keep trying every cycle for days — hundreds of refused
 * writes against an account already under review, which is precisely the
 * behaviour that turns a warning into a ban. Three failures in a row and the
 * page is left alone for six hours.
 */
const FAILURES_BEFORE_PAUSE = 3;
const PAUSE_HOURS = 6;

const SENSITIVE_KEYWORDS = [
  "killed", "murder", "rape", "sexual assault", "suicide", "dead body",
  "mass shooting", "school shooting", "child abuse", "child exploitation",
  "domestic violence", "homicide", "manslaughter", "fatal", "death toll",
  "massacre", "terrorist", "terrorism", "bomb threat", "hostage",
  "overdose", "drug bust", "human trafficking", "kidnapping",
  "molestation", "pedophile", "arson death", "hate crime",
  // Facebook distribuie greu / marchează: crimă, accidente, moarte, poliție, politică, sănătate, bani rapizi
  "shooting", "shootings", "shot", "stabbing", "stabbed", "assault", "arrest", "arrested", "charged", "sentenced", "indicted", "jail", "prison",
  "police", "sheriff", "suspect", "suspects", "robbery", "burglary", "theft", "stolen", "fraud", "scam", "lawsuit", "sued",
  "crash", "crashes", "collision", "wreck", "dies", "died", "death", "deaths", "deadly", "killing", "kills", "fatality", "obituary", "funeral",
  "drowned", "drowning", "missing", "amber alert", "abuse", "violence", "gun", "guns", "gunman", "weapon", "weapons", "drug", "drugs", "fentanyl",
  "trump", "biden", "harris", "democrat", "republican", "gop", "election", "elections", "ballot", "vote", "voters", "governor", "senator",
  "congress", "lawmaker", "lawmakers", "legislature", "legislative", "legislator", "legislation", "immigration", "immigrants", "ice agents", "ice raid", "deport", "deported", "deportation", "abortion", "protest", "protesters", "war", "israel", "gaza",
  "ukraine", "russia", "vaccine", "vaccines", "covid", "cancer", "outbreak", "crypto", "bitcoin", "lottery", "casino", "gambling",
];
/** Categorii care nu merg niciodată pe Facebook; din restul, întâi cele cele mai „curate". */
const FB_SKIP_CATEGORIES = ["politics", "opinion", "crime", "obituaries", "health"];

const SENSITIVE_RE = new RegExp(`[^a-z](${SENSITIVE_KEYWORDS.map((k) => k.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?![a-z])`, "i");

function isSensitiveContent(title: string, excerpt: string | null): boolean {
  const text = ` ${title} ${excerpt || ""} `.toLowerCase();
  // starts on a word boundary, so "war" does not catch "award", "dies" not "studies", "sued" not "issued"
  return SENSITIVE_RE.test(text);
}

/**
 * The day's second post promotes the Business Guide instead of a news story: this week's Business of
 * the Week story if it has not gone out yet, else one listed business (owner-confirmed first, never
 * the same one within 90 days), else, at most weekly, the guide itself. A plain fact line and a link,
 * nothing that asks for likes or shares.
 */
async function postCouponPhoto(page: PageRow, siteSlug: string): Promise<{ ok: boolean; reason: string; details?: unknown } | null> {
  const site = sites[siteSlug];
  if (!site) return null;
  await query(`ALTER TABLE facebook_posts ADD COLUMN IF NOT EXISTS business_id INTEGER, ADD COLUMN IF NOT EXISTS kind VARCHAR(20), ADD COLUMN IF NOT EXISTS deal_id INTEGER`);
  const { rows: today } = await query(`SELECT 1 FROM facebook_posts WHERE page_id = $1 AND kind = 'coupon' AND status = 'success' AND posted_at > NOW() - INTERVAL '20 hours' LIMIT 1`, [page.page_id]);
  if (today[0]) return null;
  const { rows } = await query(
    `SELECT d.id, d.title, d.code, d.expires_at, b.id AS business_id, b.name, b.city FROM business_deals d JOIN businesses b ON b.id = d.business_id
      WHERE d.site_slug = $1 AND d.status = 'live' AND d.expires_at >= current_date + 2 AND b.status = 'active'
        AND NOT EXISTS (SELECT 1 FROM facebook_posts fp WHERE fp.kind = 'coupon' AND fp.deal_id = d.id AND fp.page_id = $2 AND fp.status = 'success')
      ORDER BY d.created_at ASC LIMIT 1`, [siteSlug, page.page_id]);
  const d = rows[0] as { id: number; title: string; code: string | null; expires_at: string; business_id: number; name: string; city: string } | undefined;
  if (!d) return null;
  const until = new Date(d.expires_at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  const msg = `🏷️ ${d.name} in ${d.city}: ${d.title}${d.code ? ` with code ${d.code}` : ""}. Valid until ${until}.\n\nPrint the coupon or show it on your phone: https://${site.domain}/directory/coupon/${d.id}`;
  const rec = (status: "success" | "error", postId: string | null, err: string | null) =>
    query(`INSERT INTO facebook_posts (deal_id, business_id, kind, site_slug, page_id, fb_post_id, status, error) VALUES ($1, $2, 'coupon', $3, $4, $5, $6, $7)`, [d.id, d.business_id, siteSlug, page.page_id, postId, status, err]);
  try {
    const r = await postPhotoToPage(page.page_id, page.access_token, `https://${site.domain}/api/directory/coupon-image?id=${d.id}`, msg);
    await rec("success", r.post_id, null);
    return { ok: true, reason: "posted_coupon", details: { post_id: r.post_id } };
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e);
    await rec("error", null, m);
    return { ok: false, reason: "post_failed", details: m };
  }
}

async function postDirectoryPromo(page: PageRow, siteSlug: string): Promise<{ ok: boolean; reason: string; details?: unknown } | null> {
  await query(`ALTER TABLE facebook_posts ADD COLUMN IF NOT EXISTS business_id INTEGER, ADD COLUMN IF NOT EXISTS kind VARCHAR(20)`);
  const site = sites[siteSlug];
  if (!site) return null;
  const record = async (status: "success" | "error", kind: string, articleId: number | null, businessId: number | null, postId: string | null, error: string | null) =>
    query(`INSERT INTO facebook_posts (article_id, business_id, kind, site_slug, page_id, fb_post_id, status, error) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [articleId, businessId, kind, siteSlug, page.page_id, postId, status, error]);

  // 1. this week's Business of the Week story
  const { rows: botw } = await query(
    `SELECT a.id, a.title, a.summary AS excerpt, a.featured_image, a.slug, a.category AS category_slug, s.slug AS site_slug
       FROM articles a JOIN sites s ON s.id = a.site_id
      WHERE s.slug = $1 AND a.author = 'Business Guide Editors' AND a.slug LIKE 'business-of-the-week-%' AND a.published_at > NOW() - INTERVAL '7 days'
        AND NOT EXISTS (SELECT 1 FROM facebook_posts fp WHERE fp.article_id = a.id AND fp.page_id = $2 AND fp.status = 'success')
      ORDER BY a.published_at DESC LIMIT 1`, [siteSlug, page.page_id]);
  if (botw[0]) {
    const article = botw[0] as ArticleForFb;
    try {
      const r = await postArticleToFacebookPage({ pageId: page.page_id, accessToken: page.access_token, article, siteDomain: site.domain, siteCity: site.city, siteState: site.state });
      await record("success", "botw", article.id, null, r.post_id, null);
      return { ok: true, reason: "posted_business_of_week", details: { post_id: r.post_id } };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await record("error", "botw", article.id, null, null, msg);
      return { ok: false, reason: "post_failed", details: msg };
    }
  }

  // 2. one listed business, with a link to its page
  const { rows: biz } = await query(
    `SELECT b.id, b.name, b.slug, b.city, b.category FROM businesses b
      WHERE b.site_slug = $1 AND b.status = 'active' AND b.phone IS NOT NULL AND (b.claimed OR b.rating_count > 0 OR b.description IS NOT NULL)
        AND NOT EXISTS (SELECT 1 FROM facebook_posts fp WHERE fp.business_id = b.id AND fp.status = 'success' AND fp.posted_at > NOW() - INTERVAL '90 days')
      ORDER BY b.claimed DESC, b.rating_count DESC, random() LIMIT 1`, [siteSlug]);
  let kind = "listing", message = "", link = "", businessId: number | null = null;
  if (biz[0]) {
    const b = biz[0] as { id: number; name: string; slug: string; city: string; category: string };
    const one = catBySlug(b.category)?.one;
    message = `${b.name}${one ? `, ${/^[aeiou]/i.test(one) ? "an" : "a"} ${one}` : ""} in ${b.city}: hours, phone and reader reviews in the ${site.name} Business Guide.`;
    link = `https://${site.domain}/directory/listing/${b.slug}`;
    businessId = b.id;
  } else {
    // 3. the guide itself, at most once a week
    const { rows: recent } = await query(`SELECT 1 FROM facebook_posts WHERE page_id = $1 AND kind = 'guide' AND status = 'success' AND posted_at > NOW() - INTERVAL '7 days' LIMIT 1`, [page.page_id]);
    if (recent[0]) return null;
    kind = "guide";
    message = `Local businesses across ${site.state}, with hours, phone numbers and reader reviews: the ${site.name} Business Guide. Owners can add theirs free.`;
    link = `https://${site.domain}/directory`;
  }
  try {
    const r = await postToPage(page.page_id, page.access_token, message, link);
    await record("success", kind, null, businessId, r.id, null);
    return { ok: true, reason: `posted_${kind}`, details: { post_id: r.id } };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await record("error", kind, null, businessId, null, msg);
    return { ok: false, reason: "post_failed", details: msg };
  }
}

async function postOneArticleForSite(siteSlug: string, maxPerHour: number): Promise<{ ok: boolean; reason: string; details?: unknown }> {
  const pageRes = await query(
    `SELECT page_id, page_name, site_slug, access_token
     FROM facebook_pages
     WHERE site_slug = $1
     LIMIT 1`,
    [siteSlug]
  );
  const page = pageRes.rows[0] as PageRow | undefined;
  if (!page) return { ok: false, reason: "no_fb_page_for_site" };

  // Pages the owner stopped by hand (e.g. restricted or unpublished): FB_PAUSED_SITES=slug1,slug2
  if ((process.env.FB_PAUSED_SITES || "").split(",").map((x) => x.trim()).includes(siteSlug)) {
    return { ok: false, reason: "paused_by_owner" };
  }

  // Back off from a page that is refusing us.
  const recentRes = await query(
    `SELECT status FROM facebook_posts
      WHERE page_id = $1 AND posted_at >= NOW() - INTERVAL '${PAUSE_HOURS} hours'
      ORDER BY posted_at DESC
      LIMIT ${FAILURES_BEFORE_PAUSE}`,
    [page.page_id]
  );
  const recent = recentRes.rows as { status: string }[];
  if (
    recent.length >= FAILURES_BEFORE_PAUSE &&
    recent.every((r) => r.status !== "success")
  ) {
    return {
      ok: false,
      reason: `paused: ${FAILURES_BEFORE_PAUSE} consecutive failures — check this page's status on Facebook`,
    };
  }

  // Two ceilings, and they do different jobs.
  //
  // The hourly one stops a burst: a page that posts twice in ten minutes
  // looks automated and Facebook cuts its reach.
  //
  // The daily one is the owner's: ten per newspaper per day. Without it the
  // hourly limit alone permits fifteen, because the posting window runs from
  // 7am to 10pm — the cap would be set by the length of the day rather than
  // by anything anyone chose.
  //
  // The day is Eastern, matching the window above; counting from "24 hours
  // ago" instead would let a page post ten in the evening and ten again the
  // next morning.
  const quotaRes = await query(
    `SELECT
       COUNT(*) FILTER (WHERE posted_at >= NOW() - INTERVAL '1 hour')::int AS last_hour,
       COUNT(*) FILTER (WHERE posted_at >= NOW() - INTERVAL '${MIN_GAP_HOURS} hours')::int AS recent,
       COUNT(*) FILTER (WHERE (posted_at AT TIME ZONE 'America/New_York')::date
                            = (NOW() AT TIME ZONE 'America/New_York')::date)::int AS today
     FROM facebook_posts
     WHERE page_id = $1 AND status = 'success'`,
    [page.page_id]
  );
  const used = quotaRes.rows[0] || { last_hour: 0, recent: 0, today: 0 };
  if ((used.last_hour || 0) >= maxPerHour) {
    return { ok: false, reason: "hourly_quota_reached" };
  }
  if ((used.recent || 0) > 0) {
    return { ok: false, reason: `posted_within_${MIN_GAP_HOURS}h` };
  }
  if ((used.today || 0) >= MAX_PER_DAY) {
    return { ok: false, reason: `daily_quota_reached (${used.today}/${MAX_PER_DAY})` };
  }

  // Coupons (owner's call, Dec 2026): a new live coupon goes out once, as a photo post (the coupon
  // picture), at most one a day, after the day's first news story.
  if ((used.today || 0) >= 1) {
    const c = await postCouponPhoto(page, siteSlug).catch(() => null);
    if (c) return c;
  }

  // Owner's call: only news stories on the pages (each with a photo, the
  // query below requires one). The Business Guide promo post is switched off;
  // set FB_DIRECTORY_PROMO=1 to bring it back.
  if (process.env.FB_DIRECTORY_PROMO === "1" && (used.today || 0) >= 1) {
    const promo = await postDirectoryPromo(page, siteSlug);
    if (promo) return promo;
  }

  // SUA adaptation: JOIN sites to get site_slug, map summary→excerpt, category→category_slug
  const articleRes = await query(
    `SELECT a.id, a.title, a.summary AS excerpt, a.featured_image, a.slug, a.category AS category_slug, s.slug AS site_slug
     FROM articles a
     JOIN sites s ON a.site_id = s.id
     LEFT JOIN facebook_posts fp
       ON fp.article_id = a.id AND fp.page_id = $2 AND fp.status = 'success'
     WHERE s.slug = $1
       AND fp.id IS NULL
       AND a.published_at >= NOW() - INTERVAL '48 hours'
       AND a.featured_image IS NOT NULL AND a.featured_image <> ''
       AND NOT (COALESCE(a.category, '') = ANY($3::text[]))
     ORDER BY CASE a.category WHEN 'business' THEN 0 WHEN 'life' THEN 0 WHEN 'guides' THEN 0 WHEN 'sports' THEN 1 ELSE 2 END,
              a.published_at DESC NULLS LAST, a.id DESC
     LIMIT 40`,
    [siteSlug, page.page_id, FB_SKIP_CATEGORIES]
  );
  // only a story with nothing in title or summary that Facebook flags (crime, accidents, death, politics, health…)
  const article = (articleRes.rows as ArticleForFb[]).find((a) => !isSensitiveContent(a.title, a.excerpt));
  if (!article) return { ok: false, reason: articleRes.rows.length ? "only_sensitive_articles" : "no_new_article" };

  const siteCfg = sites[siteSlug];
  const siteDomain = siteCfg?.domain || `${siteSlug}.com`;

  try {
    const r = await postArticleToFacebookPage({
      pageId: page.page_id,
      accessToken: page.access_token,
      article,
      siteDomain,
      siteCity: siteCfg?.city,
      siteState: siteCfg?.state,
    });
    await query(
      `INSERT INTO facebook_posts (article_id, site_slug, page_id, fb_post_id, status)
       VALUES ($1, $2, $3, $4, 'success')`,
      [article.id, siteSlug, page.page_id, r.post_id]
    );
    return { ok: true, reason: "posted", details: { post_id: r.post_id, comment_id: r.comment_id, article_id: article.id } };
  } catch (e) {
    const errMsg = e instanceof Error ? e.message : String(e);
    await query(
      `INSERT INTO facebook_posts (article_id, site_slug, page_id, status, error)
       VALUES ($1, $2, $3, 'error', $4)`,
      [article.id, siteSlug, page.page_id, errMsg]
    );
    return { ok: false, reason: "post_failed", details: errMsg };
  }
}

/**
 * Deterministic per-site slot (0-11) inside the hour.
 * Spreads the 50 pages across twelve 5-minute buckets so they never post
 * simultaneously — simultaneous network-wide posting is the strongest
 * "coordinated inauthentic behavior" signal Facebook looks for.
 */
function siteSlot(slug: string): number {
  let h = 0;
  for (let i = 0; i < slug.length; i++) {
    h = (h * 31 + slug.charCodeAt(i)) >>> 0;
  }
  return h % 12;
}

/** Each paper's own first hour of the day (7-11 AM Eastern), so mornings don't start with every page at once. */
function siteStartHour(slug: string): number {
  let h = 7;
  for (let i = 0; i < slug.length; i++) h = (h * 17 + slug.charCodeAt(i)) >>> 0;
  return 7 + (h % 5);
}

export async function GET(req: NextRequest) {
  const key = req.nextUrl.searchParams.get("key");
  const secret = process.env.CRON_SECRET;
  if (secret && key !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // The off switch, checked before anything else so a disabled network
  // makes no Facebook calls at all and writes no error rows.
  if (MAX_PER_DAY <= 0) {
    return NextResponse.json({ message: "Facebook posting is off (FB_MAX_PER_DAY=0)", posted: 0 });
  }

  // Only post during US hours: 7 AM - 10 PM EST (UTC-5)
  const now = new Date();
  const estHour = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" })).getHours();
  const forceAll = req.nextUrl.searchParams.get("all") === "1";
  if (!forceAll && (estHour < 7 || estHour >= 22)) {
    return NextResponse.json({ message: "Outside posting hours (7 AM - 10 PM EST)", estHour });
  }

  await ensureSchema();
  // One newly connected Page is linked to its newspaper per day.
  await rolloutNextPage(Object.fromEntries(Object.entries(sites).map(([k, v]) => [k, (v as { name: string }).name]))).catch(() => null);
  // And one Page a day gets its logo and AI cover; not awaited, the image takes a minute.
  void brandNextPage().catch(() => null);

  const siteParam = req.nextUrl.searchParams.get("site");
  const maxPerHour = parseInt(req.nextUrl.searchParams.get("max_per_hour") || "1", 10);

  let targetSites: string[];
  if (siteParam) {
    targetSites = [siteParam];
  } else {
    const r = await query(
      `SELECT DISTINCT site_slug FROM facebook_pages WHERE site_slug IS NOT NULL AND site_slug <> ''`
    );
    targetSites = r.rows.map((row: { site_slug: string }) => row.site_slug);

    // Anti-ban stagger: each site only posts during its own 5-minute slot in
    // the hour (slot = hash(slug) % 12). The cron should run every 5 minutes;
    // each run posts only the ~4 pages whose slot matches, so the 50 pages
    // publish spread across the whole hour instead of all at once.
    if (!forceAll) {
      const currentSlot = Math.floor(new Date().getUTCMinutes() / 5);
      targetSites = targetSites.filter((slug) => siteSlot(slug) === currentSlot && estHour >= siteStartHour(slug));
    }
  }

  const results: Record<string, { ok: boolean; reason: string; details?: unknown }> = {};
  for (const slug of targetSites) {
    results[slug] = await postOneArticleForSite(slug, maxPerHour);
  }

  const summary = {
    total: targetSites.length,
    posted: Object.values(results).filter((r) => r.ok).length,
    skipped: Object.values(results).filter((r) => !r.ok).length,
  };

  return NextResponse.json({ summary, results });
}
