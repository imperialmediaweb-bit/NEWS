import type { CityGuide, Place } from "./types";
import { closedOn, priceOf } from "./index";

const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const clock = (s: string): number | null => {
  if (/^noon$/i.test(s)) return 12;
  const m = s.match(/^(\d{1,2})(?::(\d{2}))?(am|pm)$/i);
  return m ? (Number(m[1]) % 12) + (/pm/i.test(m[3]) ? 12 : 0) + Number(m[2] || 0) / 60 : null;
};
/** Opening and closing hour on a weekday, read from the hours line; null when the line doesn't say it plainly. */
export function hoursOn(p: Place, wd: number): [number, number] | null {
  if (/^always open/i.test(p.hours)) return [0, 24];
  for (const part of p.hours.split(/,\s*/)) {
    const m = part.match(/^(Daily|[A-Z][a-z]{2})(?:[–-]([A-Z][a-z]{2}))?\s+(noon|\d{1,2}(?::\d{2})?[ap]m)[–-](noon|\d{1,2}(?::\d{2})?[ap]m)/);
    if (!m) continue;
    const a = DAYS.indexOf(m[1].toLowerCase()), b = m[2] ? DAYS.indexOf(m[2].toLowerCase()) : a;
    if (m[1] !== "Daily" && !(a <= b ? wd >= a && wd <= b : wd >= a || wd <= b)) continue;
    const o = clock(m[3]), c = clock(m[4]);
    if (o !== null && c !== null) return [o, c <= o ? c + 24 : c];
  }
  return null;
}
export const hourLabel = (h: number) => { const x = h % 24, m = Math.round((x % 1) * 60); return `${Math.floor(x) % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""}${x >= 12 ? "pm" : "am"}`; };

/** Up to two places worth going to this hour: open, with time left inside, and fit for the weather. */
export function rightNow(g: CityGuide, sky: string, temp?: number): Array<{ id: string; name: string; why: string }> {
  const f = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  const iso = `${f.year}-${f.month}-${f.day}`, h = Number(f.hour) + Number(f.minute) / 60, wd = new Date(`${iso}T12:00:00Z`).getUTCDay();
  if (h < 7 || h > 22 || /-(12-25|01-01)$/.test(iso) || (wd === 4 && /-11-2[2-8]$/.test(iso))) return []; // holidays change hours
  const wet = /rain|shower|storm/i.test(sky), hot = (temp ?? 0) >= 90;
  return g.places.flatMap((p) => {
    const o = hoursOn(p, wd);
    if (!o || closedOn(p, iso) || h < o[0] || o[1] - h < Math.min(p.hoursNeeded, 1.5)) return [];
    const inside = p.tags.includes("rain"), out = p.tags.includes("outdoors");
    if ((wet || hot) && !inside) return [];
    if (h >= 20 && out) return [];
    return [{ id: p.id, name: p.name, s: (out && !wet && !hot ? 3 : 0) + (inside && (wet || hot) ? 3 : 0) + (p.adult === 0 ? 1 : 0) - (p.car ? 1 : 0),
      why: `${o[1] - o[0] >= 24 ? "Always open" : `Open until ${hourLabel(o[1])}`}, ${priceOf(p).toLowerCase()}${wet && inside ? ", and out of the rain" : hot && inside ? ", and out of the heat" : ""}.` }];
  }).sort((a, b) => b.s - a.s).slice(0, 2).map(({ id, name, why }) => ({ id, name, why }));
}
