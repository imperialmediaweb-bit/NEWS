import pool from "@/lib/db";
import { sites } from "@/config/sites";
import { FB_GRAPH } from "@/lib/facebook";
import { r2Put, r2Ready, r2Url } from "@/lib/r2";
import { photosFor } from "./photos";
import { pickStories, writeScript, type ReelScript, type Story } from "./script";
import { weatherScript } from "./weather";
import { slugOf } from "@/lib/topic-page";

/**
 * Short vertical news videos for the papers' Facebook pages. Two a day per paper in reels_sites.
 * Each one waits in /admin/reels until somebody approves it, unless reels_autopost is "1".
 * Settings live in pipeline_config: reels_on, reels_autopost, reels_sites.
 */
export type Reel = { id: number; site_slug: string; article_id: number; status: string; title: string; script: ReelScript; video_url: string | null; cover_url: string | null; seconds: number | null; fb_video_id: string | null; error: string | null; created_at: string; posted_at: string | null };

let ready: Promise<unknown> | null = null;
export const ensureReels = () => (ready ??= pool.query(`CREATE TABLE IF NOT EXISTS fb_reels (id SERIAL PRIMARY KEY, site_slug TEXT NOT NULL, article_id INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'making',
  title TEXT, script JSONB, credits TEXT, video_url TEXT, cover_url TEXT, seconds REAL, fb_video_id TEXT, error TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), posted_at TIMESTAMPTZ, UNIQUE (site_slug, article_id))`).catch((e) => { ready = null; throw e; }));

export async function setting(key: string, fallback: string): Promise<string> {
  const { rows } = await pool.query("SELECT value FROM pipeline_config WHERE key = $1", [key]).catch(() => ({ rows: [] as { value: string }[] }));
  return rows[0]?.value || fallback;
}
export async function setSetting(key: string, value: string): Promise<void> {
  const r = await pool.query("UPDATE pipeline_config SET value = $2 WHERE key = $1", [key, value]);
  if (!r.rowCount) await pool.query("INSERT INTO pipeline_config (key, value) VALUES ($1, $2)", [key, value]);
}
export const reelSites = async () => (await setting("reels_sites", "florida-express,texas-express")).split(/[,\s]+/).filter((s) => sites[s]);

/** One video at a time, whoever asks for it. */
let line: Promise<unknown> = Promise.resolve();
export function makeReel(slug: string, articleId?: number): Promise<{ ok: boolean; id?: number; note: string }> {
  const job = line.then(() => make(slug, articleId));
  line = job.catch(() => null);
  return job;
}

/** A write that must not get lost when the database is busy for a moment. */
async function save(sql: string, args: unknown[]): Promise<void> {
  for (let i = 0; ; i++) try { await pool.query(sql, args); return; } catch (e) { if (i >= 4) throw e; await new Promise((r) => setTimeout(r, 5000 * (i + 1))); }
}

const cleanUp = () => pool.query(`UPDATE fb_reels SET status = 'failed', error = 'stopped halfway' WHERE status = 'making' AND created_at < now() - interval '30 minutes'`);

/** Makes one video for a paper from its best recent story. */
async function make(slug: string, articleId?: number): Promise<{ ok: boolean; id?: number; note: string }> {
  await ensureReels(); await cleanUp();
  if (!r2Ready()) return { ok: false, note: "no video storage" };
  const site = sites[slug];
  const { rows } = await pool.query<Story>(
    `SELECT a.id, a.title, a.summary, a.content, a.category, a.slug FROM articles a JOIN sites s ON s.id = a.site_id
      WHERE s.slug = $1 AND ($2::int IS NULL OR a.id = $2) AND ($2::int IS NOT NULL OR a.published_at > now() - interval '48 hours') AND a.published_at <= now()
        AND a.category NOT IN ('sponsored', 'obituaries', 'guides', 'opinion') AND coalesce(a.author, '') NOT IN ('Press Release', 'Sponsored Content')
        AND a.title NOT ILIKE 'Business of the Week%' AND length(a.content) > 900
        AND NOT EXISTS (SELECT 1 FROM fb_reels r WHERE r.site_slug = $1 AND r.article_id = a.id AND ($2::int IS NULL OR r.status NOT IN ('failed', 'pending', 'rejected')))
      ORDER BY a.published_at DESC LIMIT 60`, [slug, articleId || null]);
  if (!rows.length) return { ok: false, note: "no new story" };
  // an old or broken date in the title means a badly made article
  const year = new Date().getFullYear(), fresh = rows.filter((a) => !(a.title.match(/\b(?:19|20)\d\d\b/g) || []).some((y) => Number(y) < year - 1));
  const order = articleId ? [articleId] : await pickStories(site.name, site.state, fresh);
  const notes: string[] = [];
  for (const id of order.slice(0, 3)) {
    const a = rows.find((x) => x.id === id)!;
    const { rows: ins } = await pool.query(`INSERT INTO fb_reels (site_slug, article_id, title) VALUES ($1,$2,$3) ON CONFLICT (site_slug, article_id) DO UPDATE SET status = 'making', error = NULL, created_at = now() WHERE fb_reels.status IN ('failed', 'pending', 'rejected') RETURNING id`, [slug, a.id, a.title]);
    if (!ins[0]) continue;
    const reel = ins[0].id as number;
    try {
      const script = await writeScript(site.name, site.state, a);
      const photos = await photosFor(a.title, site.state, script.lines, 3);
      const { renderReel } = await import("./render");
      const v = await renderReel(slug, script, photos);
      const key = `reels/${slug}-${a.id}-${Date.now().toString(36)}`;
      await r2Put(`${key}.mp4`, v.mp4, "video/mp4"); await r2Put(`${key}.jpg`, v.cover, "image/jpeg");
      await save(`UPDATE fb_reels SET status = 'pending', script = $2, credits = $3, video_url = $4, cover_url = $5, seconds = $6 WHERE id = $1`,
        [reel, JSON.stringify(script), Array.from(new Set(photos.flatMap((p) => (p ? [p.credit] : [])))).join(", "), r2Url(`${key}.mp4`), r2Url(`${key}.jpg`), v.seconds]);
      return { ok: true, id: reel, note: a.title };
    } catch (e) {
      const error = String(e).slice(0, 500); notes.push(`${a.id}: ${error}`);
      await save(`UPDATE fb_reels SET status = 'failed', error = $2 WHERE id = $1`, [reel, error]);
    }
  }
  return { ok: false, note: notes.join(" | ") || "no story good enough" };
}

/** The morning weather video has no article; its number is minus the day (20261230), so there is one a day per paper. */
const weatherNo = () => -Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date()).replace(/-/g, ""));

export function makeWeatherReel(slug: string): Promise<{ ok: boolean; id?: number; note: string }> {
  const job = line.then(() => makeWeather(slug));
  line = job.catch(() => null);
  return job;
}

async function makeWeather(slug: string): Promise<{ ok: boolean; id?: number; note: string }> {
  await ensureReels(); await cleanUp();
  if (!r2Ready()) return { ok: false, note: "no video storage" };
  const site = sites[slug], w = await weatherScript(site.name, site.state);
  if (!w) return { ok: false, note: "the daytime forecast is not out yet" };
  const title = `${site.state} weather forecast`, no = weatherNo();
  // a failed one is tried again after an hour, so a bad morning costs a few tries, not dozens
  const { rows: ins } = await pool.query(`INSERT INTO fb_reels (site_slug, article_id, title) VALUES ($1,$2,$3) ON CONFLICT (site_slug, article_id) DO UPDATE SET status = 'making', error = NULL, created_at = now()
    WHERE fb_reels.status = 'failed' AND fb_reels.created_at < now() - interval '1 hour' RETURNING id`, [slug, no, title]);
  if (!ins[0]) return { ok: false, note: "already made today" };
  const reel = ins[0].id as number;
  try {
    const photos = await photosFor(title, site.state, w.script.lines);
    const { renderReel } = await import("./render");
    const v = await renderReel(slug, w.script, photos);
    const key = `reels/${slug}-weather${-no}-${Date.now().toString(36)}`;
    await r2Put(`${key}.mp4`, v.mp4, "video/mp4"); await r2Put(`${key}.jpg`, v.cover, "image/jpeg");
    await save(`UPDATE fb_reels SET status = 'pending', script = $2, credits = $3, video_url = $4, cover_url = $5, seconds = $6 WHERE id = $1`,
      [reel, JSON.stringify({ ...w.script, link: `/weather/${slugOf(w.cities[0])}` }), Array.from(new Set(photos.flatMap((p) => (p ? [p.credit] : [])))).join(", "), r2Url(`${key}.mp4`), r2Url(`${key}.jpg`), v.seconds]);
    return { ok: true, id: reel, note: title };
  } catch (e) {
    const error = String(e).slice(0, 500);
    await save(`UPDATE fb_reels SET status = 'failed', error = $2 WHERE id = $1`, [reel, error]);
    return { ok: false, note: error };
  }
}

/** Puts one waiting video on the paper's Facebook page. Claimed first, so it can never go out twice. */
export async function postReel(id: number): Promise<{ ok: boolean; note: string }> {
  await ensureReels();
  const { rows } = await pool.query<Reel & { credits: string }>(`UPDATE fb_reels SET status = 'posting', error = NULL WHERE id = $1 AND status = 'pending' AND video_url IS NOT NULL RETURNING *`, [id]);
  const r = rows[0];
  if (!r) return { ok: false, note: "not waiting" };
  let sent = false;
  try {
    const { rows: pg } = await pool.query(`SELECT page_id, access_token FROM facebook_pages WHERE site_slug = $1 ORDER BY id LIMIT 1`, [r.site_slug]);
    if (!pg[0]) throw new Error("the page is not connected");
    const { page_id, access_token } = pg[0] as { page_id: string; access_token: string };
    const { rows: ar } = await pool.query(`SELECT slug, category FROM articles WHERE id = $1`, [r.article_id]);
    const weather = r.article_id < 0;
    if (!weather && !ar[0]) throw new Error("the article is gone");
    // a forecast is for one day: yesterday's is never posted
    if (weather && r.article_id !== weatherNo()) throw new Error("this forecast is from another day");
    const call = async (url: string, body: Record<string, string>) => {
      const x = await fetch(url, { method: "POST", body: new URLSearchParams({ ...body, access_token }), signal: AbortSignal.timeout(60000) });
      const j = await x.json().catch(() => ({}));
      if (!x.ok || j.error) throw new Error(`Facebook: ${JSON.stringify(j.error || j).slice(0, 300)}`);
      return j;
    };
    const start = await call(`${FB_GRAPH}/${page_id}/video_reels`, { upload_phase: "start" });
    const up = await fetch(start.upload_url, { method: "POST", headers: { Authorization: `OAuth ${access_token}`, file_url: r.video_url! }, signal: AbortSignal.timeout(120000) });
    const uj = await up.json().catch(() => ({}));
    if (!up.ok || uj.success === false) throw new Error(`Facebook upload: ${JSON.stringify(uj).slice(0, 300)}`);
    const text = weather
      ? `${r.script.description}\n\nFull forecast: https://${sites[r.site_slug].domain}${(r.script as ReelScript & { link?: string }).link || "/"}\n\nPhotos: ${r.credits}`
      : `${r.script.description}\n\nFull story: https://${sites[r.site_slug].domain}/${ar[0].category}/${ar[0].slug}\n\nPhotos: ${r.credits}`;
    sent = true;
    await call(`${FB_GRAPH}/${page_id}/video_reels`, { upload_phase: "finish", video_id: String(start.video_id), video_state: "PUBLISHED", description: text });
    await pool.query(`UPDATE fb_reels SET status = 'posted', fb_video_id = $2, posted_at = now() WHERE id = $1`, [id, String(start.video_id)]);
    return { ok: true, note: String(start.video_id) };
  } catch (e) {
    // refused before publishing: back to waiting. If the last step was sent, Facebook may have it, so it is never sent again by itself.
    const error = String(e).slice(0, 500);
    await pool.query(`UPDATE fb_reels SET status = $3, error = $2 WHERE id = $1`, [id, error, sent ? "check" : "pending"]);
    return { ok: false, note: error };
  }
}

export async function rejectReel(id: number) { await ensureReels(); await pool.query(`UPDATE fb_reels SET status = 'rejected' WHERE id = $1 AND status IN ('pending', 'check')`, [id]); }

export async function listReels(limit = 40): Promise<Reel[]> {
  await ensureReels();
  return (await pool.query<Reel>(`SELECT * FROM fb_reels ORDER BY id DESC LIMIT $1`, [limit])).rows;
}

/** Called every 20 minutes: at most one video made and one posted per run. First from 10 AM, second from 4 PM Eastern. */
export async function reelsTick(): Promise<unknown> {
  if ((await setting("reels_on", "0")) !== "1") return { off: true };
  await ensureReels();
  await cleanUp();
  await pool.query(`UPDATE fb_reels SET status = 'check', error = 'stopped while posting' WHERE status = 'posting' AND created_at < now() - interval '30 minutes'`);
  await pool.query(`UPDATE fb_reels SET status = 'rejected', error = 'the day passed' WHERE status = 'pending' AND article_id < 0 AND article_id <> $1`, [weatherNo()]);
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" }).format(new Date()));
  const due = hour >= 22 || hour < 10 ? 0 : hour >= 16 ? 2 : 1;
  const auto = (await setting("reels_autopost", "0")) === "1";
  // the weather video comes first, from 7 AM Eastern until noon; the two story videos keep their own hours and count
  for (const slug of due || (hour >= 7 && hour < 12) ? await reelSites() : []) {
    const { rows } = await pool.query(
      `SELECT count(*) FILTER (WHERE article_id > 0 AND status IN ('making','pending','posting','posted','check') AND (created_at AT TIME ZONE 'America/New_York')::date = (now() AT TIME ZONE 'America/New_York')::date)::int AS made,
              count(*) FILTER (WHERE status = 'pending')::int AS waiting,
              count(*) FILTER (WHERE status = 'failed' AND created_at > now() - interval '20 hours')::int AS failed,
              max(posted_at) > now() - interval '4 hours' AS recent,
              count(*) FILTER (WHERE error LIKE 'Error: Facebook%' AND created_at > now() - interval '24 hours')::int AS refused,
              coalesce(min(id) FILTER (WHERE status = 'pending' AND article_id = $2), min(id) FILTER (WHERE status = 'pending' AND created_at > now() - interval '40 hours' AND article_id > 0)) AS next,
              count(*) FILTER (WHERE article_id = $2 AND NOT (status = 'failed' AND created_at < now() - interval '1 hour'))::int AS weather
         FROM fb_reels WHERE site_slug = $1`, [slug, weatherNo()]);
    const c = rows[0];
    if (auto && c.next && !c.recent && !c.refused) return { slug, posted: await postReel(c.next) };
    if (hour >= 7 && hour < 12 && !c.weather && (await setting("reels_weather", "1")) === "1") { const made = await makeWeatherReel(slug); if (made.note !== "the daytime forecast is not out yet" && made.note !== "already made today") return { slug, weather: made }; }
    if (c.made < due && c.waiting < 4 && c.failed < 9) return { slug, made: await makeReel(slug) };
  }
  return { idle: true, hour };
}
