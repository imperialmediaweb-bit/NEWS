/**
 * CJ partner programs and where their links may show. Nothing shows for a program until CJ lists it as
 * "joined" (approved), and nothing shows on a place until its rule here says on: true.
 */
import { CJ_PIDS } from "@/config/cj-pids";

export type Program = "stay" | "tours" | "cars" | "parking" | "flights" | "cruise" | "transfer" | "luggage" | "other";

/** Matched on the advertiser name CJ sends. An approved advertiser that is not here is kept as "other": its offers show on /deals only. */
export const PROGRAMS: Array<[RegExp, Program]> = [
  [/airport ?parking|park ?sleep ?fly/i, "parking"],
  [/cruise ?direct/i, "cruise"],
  [/welcome ?pickups|carmel ?limo/i, "transfer"],
  [/radical ?storage/i, "luggage"],
  [/economy ?bookings|airport ?rental ?cars|vip ?cars|rv ?share|el ?monte/i, "cars"],
  [/frontier|cheap ?o ?air|one ?travel|momondo/i, "flights"],
  [/get ?your ?guide|city ?pass|big ?bus|isango|busch gardens|seaworld/i, "tours"],
  [/booking\.com|priceline|trip\.com|motel ?6|extended ?stay|whimstay|expedia|hotels\.com|vrbo/i, "stay"],
];
export const programOf = (advertiser: string) => PROGRAMS.find(([re]) => re.test(advertiser))?.[1] || null;

/** Which programs suit which page. A page that is not listed shows none. The names also go into the SID. */
export const PAGE_PROGRAMS: Record<string, Program[]> = {
  "article": ["tours"],
  "guide-deals": ["tours", "stay", "cars", "parking", "cruise", "transfer", "luggage", "flights"],
  "today": ["tours"], "this-weekend": ["tours", "stay"], "free": ["tours"], "indoor": ["tours"], "adults": ["tours"], "riverwalk": ["tours"],
  "ybor-city": ["tours", "stay"], "gasparilla": ["stay", "parking"], "beaches": ["stay", "cars"], "manatees": ["cars"],
  "airport-parking": ["parking"], "cruise-parking": ["parking", "cruise"], "from-the-airport": ["transfer", "cars", "luggage"],
  "things-to-do": ["tours", "stay"],
};

type Rule = {
  on?: boolean;
  /** CJ property id. Each domain has to be added in the CJ account as a property before its links go on. */
  pid?: string;
  /** Only these pages (keys of PAGE_PROGRAMS). */
  pages?: string[];
  /** Advertisers to leave out, part of the name. */
  hide?: string[];
};
const DEFAULT: Rule = { on: false };
/** Keyed by paper; `cities` overrides the state's rule. Any other paper: on with its CJ_PIDS number, for the tours box under fitting stories and the offers on /worth-it. */
const STATES: Record<string, Rule & { cities?: Record<string, Rule> }> = {
  ...Object.fromEntries(Object.entries(CJ_PIDS).map(([site, pid]) => [site, { on: true, pid, pages: ["article"] }])),
  // the whole paper: only the tours box under fitting stories; Tampa keeps every guide page (pages: undefined lifts the limit)
  "florida-express": { on: true, pid: "101969741", pages: ["article"], hide: ["carmel"], cities: { tampa: { on: true, pid: "101969741", pages: undefined } } },
};
/** Carmel's own area (its CJ welcome letter): the only papers that name it. */
export const CARMEL_STATES = ["New York", "New Jersey", "Connecticut", "Pennsylvania"];

export function affiliateRule(siteSlug: string, city: string): Rule {
  const { cities, ...state } = STATES[siteSlug] || {};
  return { ...DEFAULT, ...state, ...(cities?.[city] || {}) };
}
/** Every property the import has to ask CJ for: the links are different for each. */
export const affiliatePids = () => Array.from(new Set(Object.values(STATES).flatMap((s) => [s, ...Object.values(s.cities || {})]).flatMap((r) => (r.on && r.pid ? [r.pid] : []))));
