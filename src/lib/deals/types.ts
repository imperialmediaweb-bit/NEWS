/**
 * /deals, one page for every paper. A paper has the page only when it has its own checked data:
 *   1. copy src/lib/deals/florida.ts, fill it from the sellers' own pages, set `checked` to that day
 *   2. add it to DEALS in src/lib/deals/index.ts
 * Codes come from CJ (when the paper is approved there) and coupons from the paper's directory, by themselves.
 * Never copy a code from a coupon website.
 */
export type Ticket = {
  id: string;
  name: string;
  /** index in `areas` */
  areas: number[];
  /** gate or box office price; null when nobody sells it cheaper */
  was: number | null;
  now: number;
  /** the price is a starting price */
  from?: boolean;
  /** the saving depends on what the reader picks */
  upTo?: boolean;
  note: string;
  url: string;
  cta: string;
  guide?: string;
  img: string;
  alt: string;
};
export type Pass = { ticket: string; name: string; price: number; covers: number; not?: number[] };
export type StateDeals = {
  /** the day all prices were read, e.g. "December 30, 2026" */
  checked: string;
  areas: string[];
  tickets: Ticket[];
  /** passes against single tickets, for places with a pass */
  calc?: { question: string; places: Array<[string, number]>; passes: Pass[]; start: number[] };
  /** page title and h1, written around what readers search for */
  title: string;
  /** hero photo in /public, without the extension; a "-m" version is used on phones */
  hero?: string;
  /** one row per park: name, gate price, the park's own site (price, url), a partner (price, url), where it is cheapest */
  prices: { partner: string; rows: Array<{ name: string; gate: string; own: [string, string]; partner: [string, string?]; best: string }>; note: string };
  /** resident, military and other discounts, each from the park's own page */
  who: { title: string; intro: string; rows: Array<{ who: string; place: string; offer: string; source: string }> };
  /** the area whose partner codes are shown */
  codes: { city: string; citySlug: string };
  myths?: { who: string; source: string; items: Array<[string, string]> };
  faqs: Array<[string, string]>;
  sources: Array<[string, string]>;
  photos: Array<[string, string]>;
};
