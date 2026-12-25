import type { CityGuide, Place } from "./types";
import { tampa } from "./tampa";

const GUIDES: CityGuide[] = [tampa];
export const guideFor = (siteSlug: string, city: string) => GUIDES.find((g) => g.siteSlug === siteSlug && g.slug === city) || null;
/** The guides a paper shows in its menu, footer, sitemap and llms.txt. */
export const publishedGuides = (siteSlug: string) => GUIDES.filter((g) => g.siteSlug === siteSlug && g.published).map((g) => ({ name: g.name, href: `/guide/${g.slug}` }));

/** Sub-pages a guide has facts for, each built on one thing people search. */
export const guideTopics = (g: CityGuide) => [
  ...(g.landmarks ? [
    { slug: "explore", menu: "Photo guide", label: `${g.name} photo guide and coin hunt`, about: "take a photo to learn what you see, hear the story as you walk, collect 12 coins" },
    { slug: "cruise-day", menu: "Cruise day", label: `A few hours in ${g.name} before or after a cruise`, about: "a plan that fits your hours and gets you back on time" },
    { slug: "trip-cost", menu: "Trip cost", label: `What a ${g.name} trip costs`, about: "tickets, parking or taxi and food added up from checked prices" },
  ] : []),
  ...(g.calendar ? [{ slug: "today", menu: "Today", label: `Things to do in ${g.name} today`, about: "what is on today and tonight, the weather and what is open right now" }] : []),
  ...(g.calendar ? [{ slug: "this-weekend", menu: "This weekend", label: `Things to do in ${g.name} this weekend`, about: "events by day from the official calendar, weather and what is open" }] : []),
  ...(g.free ? [{ slug: "free", menu: "Free", label: `Free things to do in ${g.name}`, about: "free places, free days and what is not free" }] : []),
  ...(g.cruise ? [{ slug: "cruise-parking", menu: "Cruise parking", label: `${g.name} cruise port parking`, about: "official garage, nearby lots with prices, terminals and who parks free" }] : []),
  ...(g.pages || []).map(({ slug, menu, label, about }) => ({ slug, menu, label, about })),
];
export const pageOf = (g: CityGuide, slug: string) => g.pages?.find((p) => p.slug === slug);
/** The page of a published guide that fits a headline or a question, or null. */
export const pageFor = (g: CityGuide, text: string) => g.pages?.find((p) => new RegExp(`\\b(${p.match})`, "i").test(text)) || null;
export const publishedTopics = (siteSlug: string) => GUIDES.filter((g) => g.siteSlug === siteSlug && g.published).flatMap((g) => guideTopics(g).map((t) => ({ ...t, href: `/guide/${g.slug}/${t.slug}` })));

export const usd = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;
export const priceOf = (p: Place) => (p.adult === null ? "Check price" : p.adult === 0 ? "Free" : `${p.from ? "from " : ""}${usd(p.adult)}`);
export const mapUrl = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

/** Closed that date by weekday, season or holiday? */
export function closedOn(p: Place, iso: string): boolean {
  const d = new Date(`${iso}T12:00:00Z`), md = iso.slice(5), wd = d.getUTCDay();
  if (!p.days.includes(wd)) return true;
  if (p.season) { const [a, b] = p.season; if (a > b ? md < a && md > b : md < a || md > b) return true; }
  const thanksgiving = d.getUTCMonth() === 10 && wd === 4 && d.getUTCDate() >= 22 && d.getUTCDate() <= 28;
  return !!p.closed?.some((c) => (c === "thanksgiving" ? thanksgiving : c === "easter" ? iso === easter(d.getUTCFullYear()) : c === md));
}
function easter(y: number) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return `${y}-${String(Math.floor(n / 31)).padStart(2, "0")}-${String((n % 31) + 1).padStart(2, "0")}`;
}

/**
 * Partner links. Without an account id in the environment a slot is not a paid link and is not shown.
 * AFF_GYG_ID = GetYourGuide partner id; AFF_HOTELS_URL = a full tracking link (CJ, Awin...) with {city} where the town goes.
 */
export function partnerLinks(city: string, state: string) {
  const out: Array<{ kind: "tours" | "stay"; label: string; href: string }> = [];
  const gyg = process.env.AFF_GYG_ID, hotels = process.env.AFF_HOTELS_URL;
  if (gyg) out.push({ kind: "tours", label: `Tours and tickets in ${city}`, href: `https://www.getyourguide.com/s/?q=${encodeURIComponent(`${city}, ${state}`)}&partner_id=${encodeURIComponent(gyg)}` });
  if (hotels) out.push({ kind: "stay", label: `Hotel prices in ${city}`, href: hotels.replace("{city}", encodeURIComponent(`${city}, ${state}`)) });
  return out;
}
