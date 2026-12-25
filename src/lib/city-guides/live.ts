import pool from "@/lib/db";
import { dirSchema } from "@/lib/directory";
import type { TopicPage } from "./types";

/** Live figures for guide pages. Anything that can't be read is left off the page, never guessed. */
export type Water = { name: string; f: number; at: string; id: string };
const store = ((globalThis as unknown as { __cgWater?: Map<string, { at: number; w: Water | null }> }).__cgWater ??= new Map());

/** Latest water temperature at a NOAA station, read at most every 20 minutes. A reading older than 12 hours is dropped. */
export async function waterTemp(id: string, name: string): Promise<Water | null> {
  const hit = store.get(id);
  if (hit && Date.now() - hit.at < 20 * 60e3) return hit.w;
  let w: Water | null = null;
  try {
    const r = await fetch(`https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?product=water_temperature&date=latest&station=${id}&units=english&time_zone=gmt&format=json&application=cityguide`, { signal: AbortSignal.timeout(4000), cache: "no-store" });
    const d = (await r.json())?.data?.[0], f = Number(d?.v), at = Date.parse(`${String(d?.t).replace(" ", "T")}:00Z`);
    if (d?.v && f > 32 && f < 100 && Date.now() - at < 12 * 3600e3) w = { id, name, f, at: new Date(at).toLocaleString("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", minute: "2-digit" }) };
  } catch { w = hit?.w && Date.now() - hit.at < 6 * 3600e3 ? hit.w : null; }
  store.set(id, { at: Date.now(), w });
  return w;
}

export type Near = { slug: string; name: string; address: string; phone: string | null; category: string; miles: number };
/** Listed businesses around a point, closest first. Payment plays no part in this order. */
export async function nearby(site: string, city: string, n: NonNullable<TopicPage["near"]>, limit = 12): Promise<Near[]> {
  await dirSchema();
  const { rows } = await pool.query(
    `SELECT slug, name, address, phone, category, miles FROM (
       SELECT DISTINCT ON (lower(name)) slug, name, address, phone, category,
              sqrt(power((lat - $3) * 69, 2) + power((lon - $4) * 69 * cos(radians($3)), 2)) AS miles
         FROM businesses WHERE site_slug = $1 AND city_slug = $2 AND status = 'active' AND category = ANY($5) AND lat IS NOT NULL AND address IS NOT NULL
        ORDER BY lower(name), miles) x
      WHERE miles <= $6 ORDER BY miles LIMIT $7`, [site, city, n.lat, n.lon, n.cats, n.miles, limit]);
  return rows.map((r) => ({ ...r, miles: Number(r.miles) }));
}
