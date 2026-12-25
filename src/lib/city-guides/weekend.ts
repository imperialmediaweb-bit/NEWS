import type { CityGuide } from "./types";

/**
 * What is on this weekend, read from the city's official tourism calendar (its public schema.org Event data).
 * Only facts are used (name, dates, place) and every event links to the calendar's own page.
 */
export type CityEvent = { name: string; url: string; start: string; end: string; venue: string; town: string; address: string };
const day = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
export const todayIn = (tz: string) => new Date().toLocaleDateString("en-CA", { timeZone: tz });

/** Friday, Saturday and Sunday: the running weekend from Friday on, otherwise the coming one. */
export function weekendOf(today: string): [string, string, string] {
  const wd = new Date(`${today}T12:00:00Z`).getUTCDay(), fri = day(today, wd === 0 ? -2 : 5 - wd);
  return [fri, day(fri, 1), day(fri, 2)];
}
export const dateLabel = (iso: string, o: Intl.DateTimeFormatOptions = { weekday: "long", month: "long", day: "numeric" }) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { ...o, timeZone: "UTC" });
export function rangeLabel([a, , c]: [string, string, string]) {
  const y = c.slice(0, 4), short = { month: "long", day: "numeric" } as const;
  return `${dateLabel(a, short)}–${a.slice(5, 7) === c.slice(5, 7) ? Number(c.slice(8)) : dateLabel(c, short)}, ${y}`;
}

const clean = (v: unknown, n = 140) => String(v || "").replace(/&#(\d+);/g, (_, c) => String.fromCodePoint(Number(c))).replace(/&#x([0-9a-f]+);/gi, (_, c) => String.fromCodePoint(parseInt(c, 16)))
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim().slice(0, n);
type Node = Record<string, unknown>;
const events = (x: unknown): Node[] => (Array.isArray(x) ? x.flatMap(events) : x && typeof x === "object" ? ((x as Node)["@type"] === "Event" ? [x as Node] : Object.values(x).flatMap(events)) : []);
const store = ((globalThis as unknown as { __cgEvents?: Map<string, { at: number; list: CityEvent[] }> }).__cgEvents ??= new Map());

/** Read at most every 6 hours; if the calendar is down the last good copy stays (past events drop out by date). */
export async function cityEvents(g: CityGuide): Promise<CityEvent[]> {
  if (!g.calendar) return [];
  const hit = store.get(g.slug);
  if (hit && Date.now() - hit.at < 6 * 3600e3) return hit.list;
  try {
    const r = await fetch(g.calendar.url, { signal: AbortSignal.timeout(6000), cache: "no-store", headers: { "User-Agent": "Mozilla/5.0 (compatible; CityGuideBot/1.0)" } });
    if (!r.ok) throw new Error(String(r.status));
    const html = await r.text(), host = new URL(g.calendar.url).host, seen = new Set<string>(), list: CityEvent[] = [];
    for (const [, json] of Array.from(html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g))) {
      let data: unknown;
      try { data = JSON.parse(json); } catch { continue; }
      for (const e of events(data)) {
        const loc = (e.location || {}) as Node, ad = (loc.address || {}) as Node, url = String(e.url || "");
        const start = String(e.startDate || "").slice(0, 10), end = String(e.endDate || start).slice(0, 10);
        if (!url.startsWith(`https://${host}/`) || seen.has(url) || !/^\d{4}-\d\d-\d\d$/.test(start) || !/^\d{4}-\d\d-\d\d$/.test(end) || /Cancel|Postpone/i.test(String(e.eventStatus || ""))) continue;
        seen.add(url);
        list.push({ name: clean(e.name), url, start, end, venue: clean(loc.name, 80), town: clean(ad.addressLocality, 40), address: clean(ad.streetAddress, 80) });
      }
    }
    if (!list.length) throw new Error("no events");
    store.set(g.slug, { at: Date.now(), list });
    return list;
  } catch {
    if (hit) store.set(g.slug, { at: Date.now() - 5.5 * 3600e3, list: hit.list }); // try again in half an hour
    return hit?.list || [];
  }
}

/** Split into one list per day, things that run across the weekend, and what comes after it. */
export function sortWeekend(list: CityEvent[], w: [string, string, string]) {
  const byDay = w.map((d) => list.filter((e) => e.start === d && e.end === d));
  const running = list.filter((e) => e.start !== e.end && e.start <= w[2] && e.end >= w[0]);
  const next = list.filter((e) => e.start > w[2] && e.start <= day(w[2], 10)).sort((a, b) => a.start.localeCompare(b.start));
  /** a long run is usually a series with set dates, so the reader is told to check the day */
  const series = (e: CityEvent) => (Date.parse(e.end) - Date.parse(e.start)) / 86400000 > 10;
  return { byDay, running, next, series };
}
