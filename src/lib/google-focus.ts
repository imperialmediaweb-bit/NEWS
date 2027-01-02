import pool from "@/lib/db";
import { getSiteId } from "@/lib/site-id";
import { sites } from "@/config/sites";
import { GOOGLE_HIDDEN } from "@/config/google-hidden";
import { PLACES } from "@/lib/pipeline/relevance";

/**
 * Google test on a few papers (27.12.2026): show Google the best local stories
 * instead of the whole archive.
 *
 *  - stories imported from the old WordPress sites, without a source, carry a tag
 *    for Google only (googlebot noindex). They stay online, in our sitemaps and
 *    open to Bing, ChatGPT, Claude, Perplexity and everybody else.
 *  - anything paid is never touched, nor any old story that ever brought a
 *    reader from another site (Google, an AI assistant, a link).
 *  - google_picks holds up to 300 of the paper's own local stories: they fill
 *    /google-sitemap.xml, /local-stories and the link boxes.
 *
 * To undo: take the paper out of GOOGLE_FOCUS.
 */
export const GOOGLE_FOCUS = new Set(["florida-express", "texas-express", "north-carolina-express"]);

/**
 * Papers where only the old sourceless import is hidden from Google (owner's decision, 01.01.2027; Georgia first).
 * Unlike the test above, old stories about the paper's own state stay, when they have 200 words and run on no other
 * paper of ours. No picks, no link boxes. To undo: take the paper out of this list.
 */
export const GOOGLE_TIDY = new Set([
  "georgia-express",
  "hawaii-express", "kentucky-express", "minnesota-express", "mississippi-express", "nebraska-express", "nevada-express", "new-mexico-express", "oklahoma-express", "south-carolina-express", "tennessee-express",
  "alabama-express", "arkansas-express", "california-express", "colorado-express", "connecticut-express",
  "delaware-express", "idaho-express", "illinois-express", "indiana-express", "iowa-express",
  "louisiana-express", "maine-express", "maryland-express", "massachusetts-express", "michigan-express",
  "missouri-express", "montana-express", "new-hampshire-express", "new-jersey-express", "new-york-express",
  "north-dakota-express", "ohio-express", "oregon-express", "pennsylvania-express", "rhode-island-express",
  "vermont-express", "virginia-express", "washington-express", "west-virginia-express", "wyoming-express",
  "arizona-express", "kansas-express", "wisconsin-express", "alaska-express", "utah-express",
]);
export const hidesOld = (siteSlug: string) => GOOGLE_FOCUS.has(siteSlug) || GOOGLE_TIDY.has(siteSlug);

export const MAX_PICKS = 300;
const PAID_AUTHORS = ["sponsored content", "press release", "obituary", "business guide editors"];
const PAID_SECTIONS = ["sponsored", "press-release", "press-releases", "obituaries", "guides"];
/** marker row of google_keep: the paper's list of protected stories has been filled */
const READY = "*";

export type Pick = { title: string; path: string; image: string | null; place: string | null; published_at: string };

const cache = new Map<string, { at: number; picks: Pick[] }>();
let ready: Promise<unknown> | null = null;
function schema() {
  ready ??= pool.query(`
    CREATE TABLE IF NOT EXISTS google_picks (
      site_slug TEXT NOT NULL, article_id BIGINT NOT NULL, place TEXT, score REAL NOT NULL,
      active BOOLEAN NOT NULL DEFAULT true, picked_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (site_slug, article_id));
    CREATE TABLE IF NOT EXISTS google_keep (site_slug TEXT NOT NULL, slug TEXT NOT NULL, PRIMARY KEY (site_slug, slug));
    ALTER TABLE google_keep ADD COLUMN IF NOT EXISTS why TEXT NOT NULL DEFAULT 'reader';`)
    .catch((e) => { ready = null; throw e; });
  return ready;
}

/** Old import without a source, nothing paid. The same rule in SQL is OLD_SQL. */
function isOldImport(a: Record<string, unknown>): boolean {
  return !!a.wp_original_id && !String(a.source_url || "").trim()
    && !PAID_AUTHORS.includes(String(a.author || "").trim().toLowerCase())
    && !PAID_SECTIONS.includes(String(a.category || "").trim().toLowerCase().replace(/\s+/g, "-"));
}
const list = (x: string[]) => x.map((s) => `'${s}'`).join(",");
const OLD_SQL = `a.wp_original_id IS NOT NULL AND trim(coalesce(a.source_url, '')) = ''
  AND lower(trim(coalesce(a.author, ''))) NOT IN (${list(PAID_AUTHORS)})
  AND replace(lower(trim(coalesce(a.category, ''))), ' ', '-') NOT IN (${list(PAID_SECTIONS)})`;

/** Should Google (only Google) leave this story out? When in doubt, no. */
export async function hiddenFromGoogle(siteSlug: string, article: Record<string, unknown> | null): Promise<boolean> {
  if (article && GOOGLE_HIDDEN.has(`${siteSlug}/${article.slug}`)) return true;
  if (!article || !hidesOld(siteSlug) || !isOldImport(article)) return false;
  try {
    const { rows } = await pool.query("SELECT slug FROM google_keep WHERE site_slug = $1 AND slug = ANY($2::text[])", [siteSlug, [READY, String(article.slug)]]);
    return rows.length === 1 && rows[0].slug === READY;
  } catch {
    return false;
  }
}

function placeOf(title: string, state: string): string | null {
  const t = title.toLowerCase();
  for (const n of [...(PLACES[state] || [])].sort((a, b) => b.length - a.length)) {
    if (new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(t)) return n;
  }
  return null;
}

/** Old imports about the paper's own state: the headline names the state or one of its towns, 200 words, on no other paper of ours. */
async function oldLocal(siteId: number, state: string): Promise<string[]> {
  const { rows } = await pool.query(
    `SELECT a.slug, a.title FROM articles a
      WHERE a.site_id = $1 AND ${OLD_SQL}
        AND array_length(regexp_split_to_array(trim(regexp_replace(coalesce(a.content, ''), '<[^>]+>', ' ', 'g')), '\\s+'), 1) >= 200
        AND NOT EXISTS (SELECT 1 FROM articles b WHERE b.slug = a.slug AND b.site_id <> a.site_id)`, [siteId]);
  return rows.filter((r) => ownStory(String(r.title), state)).map((r) => String(r.slug));
}

/** Names that hold a state or a town but are not about it: other outlets, the capital, clubs abroad. */
export const NOT_A_PLACE = /\b(the )?(new york (times|post|magazine)|new yorker|washington (post|times|examiner|commanders|wizards|capitals|nationals)|(george|denzel|kerry) washington|los angeles times|la times|chicago (tribune|sun-times)|boston (globe|herald)|seattle times|denver post|detroit (news|free press)|baltimore sun|houston chronicle|philadelphia inquirer|manchester (united|city)|indiana jones)\b/gi;

export function ownStory(title: string, state: string): boolean {
  let t = title.replace(NOT_A_PLACE, " ");
  if (state === "Virginia") t = t.replace(/\bwest virginia(ns?)?\b/gi, " ");
  // "Washington" alone is nearly always the federal government
  const name = state === "Washington" ? "Washington State" : state;
  const people = state === "Colorado" ? "|coloradans?" : state === "Indiana" ? "|hoosiers?" : "";
  return new RegExp(`\\b(${name}(n|ns|an|ans|r|rs|er|ers|ders?|'s|\u2019s)?${people})\\b`, "i").test(t) || !!placeOf(t, state);
}

/** Refill the protected list and choose the best local stories of one paper. */
export async function refreshFocus(siteSlug: string): Promise<{ kept: number; picks: number }> {
  if (!hidesOld(siteSlug)) return { kept: 0, picks: 0 };
  await schema();
  const siteId = await getSiteId(siteSlug);
  const site = sites[siteSlug];
  if (siteId === null || !site) return { kept: 0, picks: 0 };

  // every story that brought a person from somewhere else, whatever the source
  await pool.query(
    `INSERT INTO google_keep (site_slug, slug)
     SELECT DISTINCT $1::text, split_part(split_part(path, '?', 1), '/', 3) FROM page_views
      WHERE site_id = $2 AND is_bot IS NOT TRUE AND coalesce(referrer, '') <> '' AND referrer NOT ILIKE '%' || $3 || '%'
        AND split_part(split_part(path, '?', 1), '/', 3) <> ''
     ON CONFLICT DO NOTHING`, [siteSlug, siteId, site.domain]);
  if (GOOGLE_TIDY.has(siteSlug)) {
    const local = await oldLocal(siteId, site.state);
    await pool.query("INSERT INTO google_keep (site_slug, slug, why) SELECT $1, unnest($2::text[]), 'local' ON CONFLICT DO NOTHING", [siteSlug, local]);
  }
  await pool.query("INSERT INTO google_keep (site_slug, slug) VALUES ($1, $2) ON CONFLICT DO NOTHING", [siteSlug, READY]);
  if (!GOOGLE_FOCUS.has(siteSlug)) {
    const { rows: k } = await pool.query("SELECT count(*)::int - 1 AS n FROM google_keep WHERE site_slug = $1", [siteSlug]);
    return { kept: k[0].n, picks: 0 };
  }

  const { rows } = await pool.query(
    `SELECT id, title, source_count, length(content) AS len, extract(epoch FROM now() - published_at) / 86400 AS days
       FROM articles
      WHERE site_id = $1 AND wp_original_id IS NULL AND trim(coalesce(source_url, '')) <> ''
        AND category IN ('local-news', 'business', 'life', 'politics', 'sports', 'crime')
        AND lower(trim(coalesce(author, ''))) NOT IN (${list(PAID_AUTHORS)})
        AND published_at > now() - interval '120 days' AND published_at <= now()
        AND length(content) >= 2000 AND coalesce(featured_image, '') <> '' AND slug ~* '^[a-z0-9-]+$'`, [siteId]);
  const scored = rows.map((r) => {
    const place = placeOf(String(r.title), site.state);
    const score = (place ? 4 : 0) + (Number(r.source_count) >= 2 ? 4 : 0) + Math.min(3, Number(r.len) / 2000) + 2 * (1 - Number(r.days) / 120);
    return { id: Number(r.id), place, score };
  }).sort((a, b) => b.score - a.score);
  // no town takes over the list
  const perPlace = new Map<string, number>();
  const best: typeof scored = [];
  for (const s of scored) {
    const k = s.place || "", n = perPlace.get(k) || 0;
    if (n >= (k ? 40 : 60)) continue;
    perPlace.set(k, n + 1);
    best.push(s);
    if (best.length >= MAX_PICKS) break;
  }
  if (best.length) {
    await pool.query(
      `INSERT INTO google_picks (site_slug, article_id, place, score)
       SELECT $1, * FROM unnest($2::bigint[], $3::text[], $4::real[])
       ON CONFLICT (site_slug, article_id) DO UPDATE SET place = excluded.place, score = excluded.score, active = true`,
      [siteSlug, best.map((b) => b.id), best.map((b) => b.place), best.map((b) => b.score)]);
    await pool.query("UPDATE google_picks SET active = false WHERE site_slug = $1 AND active AND NOT (article_id = ANY($2::bigint[]))", [siteSlug, best.map((b) => b.id)]);
  }
  cache.delete(siteSlug);
  const { rows: k } = await pool.query("SELECT count(*)::int - 1 AS n FROM google_keep WHERE site_slug = $1", [siteSlug]);
  return { kept: k[0].n, picks: best.length };
}

/** The paper's chosen stories, best first (kept 10 minutes in memory). */
export async function picksOf(siteSlug: string, strict = false): Promise<Pick[]> {
  if (!GOOGLE_FOCUS.has(siteSlug)) return [];
  const c = cache.get(siteSlug);
  if (c && Date.now() - c.at < 600_000) return c.picks;
  try {
    const { rows } = await pool.query(
      `SELECT a.title, a.slug, a.category, a.featured_image, a.published_at, p.place
         FROM google_picks p JOIN articles a ON a.id = p.article_id
        WHERE p.site_slug = $1 AND p.active ORDER BY p.score DESC LIMIT ${MAX_PICKS}`, [siteSlug]);
    const picks = rows.map((r) => ({
      title: String(r.title), path: `/${String(r.category || "local-news").toLowerCase().replace(/\s+/g, "-")}/${r.slug}`,
      image: r.featured_image || null, place: r.place || null, published_at: new Date(r.published_at).toISOString(),
    }));
    cache.set(siteSlug, { at: Date.now(), picks });
    return picks;
  } catch (e) {
    console.error("[google-focus] picks", siteSlug, e instanceof Error ? e.message : e);
    if (!c && strict) throw e;
    return c?.picks || [];
  }
}

/** A few of them for one page: the same page always links the same stories, so all 300 get linked from somewhere. */
export async function somePicks(siteSlug: string, seed: number, n: number, notPath?: string): Promise<Pick[]> {
  const all = (await picksOf(siteSlug)).filter((p) => p.path !== notPath);
  if (all.length <= n) return all;
  return Array.from({ length: n }, (_, i) => all[(Math.abs(seed) * n + i) % all.length]);
}

/** Counts for the admin report. */
export async function focusReport(siteSlug: string) {
  await schema();
  const siteId = await getSiteId(siteSlug);
  const { rows } = await pool.query(
    `SELECT count(*)::int AS articles, count(*) FILTER (WHERE ${OLD_SQL})::int AS old_imports,
            count(*) FILTER (WHERE ${OLD_SQL} AND NOT EXISTS (SELECT 1 FROM google_keep k WHERE k.site_slug = $2 AND k.slug = a.slug))::int AS hidden_from_google,
            count(*) FILTER (WHERE ${OLD_SQL} AND EXISTS (SELECT 1 FROM google_keep k WHERE k.site_slug = $2 AND k.slug = a.slug AND k.why = 'local'))::int AS kept_local
       FROM articles a WHERE a.site_id = $1`, [siteId, siteSlug]);
  const { rows: sample } = await pool.query(
    `(SELECT 'hidden' AS kind, a.category || '/' || a.slug AS path, a.author, a.published_at::date::text AS day FROM articles a
       WHERE a.site_id = $1 AND ${OLD_SQL} AND NOT EXISTS (SELECT 1 FROM google_keep k WHERE k.site_slug = $2 AND k.slug = a.slug) ORDER BY random() LIMIT 25)
     UNION ALL
     (SELECT 'protected', a.category || '/' || a.slug, a.author, a.published_at::date::text FROM articles a JOIN google_keep k ON k.site_slug = $2 AND k.slug = a.slug
       WHERE a.site_id = $1 AND ${OLD_SQL} ORDER BY random() LIMIT 15)`, [siteId, siteSlug]);
  const picks = await picksOf(siteSlug);
  const { rows: on } = await pool.query("SELECT 1 FROM google_keep WHERE site_slug = $1 AND slug = $2", [siteSlug, READY]);
  // not filled yet: nothing is hidden, and this is how many old local stories would stay
  const wouldStay = GOOGLE_TIDY.has(siteSlug) && !on.length && siteId !== null ? (await oldLocal(siteId, sites[siteSlug].state)).length : undefined;
  return { site: siteSlug, on: on.length > 0, wouldStay, ...rows[0], picks: picks.length, withTown: picks.filter((p) => p.place).length, sample, best: picks.slice(0, 8).map((p) => p.title) };
}
