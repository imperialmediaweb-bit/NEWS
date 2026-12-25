export type Row = [label: string, value: string, note: string, url: string];
export type Place = {
  id: string; name: string; area: string; address?: string;
  /** null = the price could not be confirmed, so it is never shown or added up */
  adult: number | null; child: number | null; childNote?: string; from?: boolean;
  tags: string[]; days: number[]; hours: string; hoursNeeded: number; car?: boolean;
  /** MM-DD range when it only opens part of the year */
  season?: [string, string]; closed?: string[]; text: string; url: string;
  /** a real, licensed photo with its credit */
  photo?: { src: string; credit: string; url: string };
};
/** One section of a data-driven page. Two `half` blocks in a row sit side by side. */
export type Block = {
  h: string; half?: boolean; lead?: string; rows?: Row[]; steps?: Array<[string, string]>; bullets?: string[]; list?: Array<[string, string]>;
  /** stops along a walk: name, distance, what is there */
  stops?: Array<[string, string, string]>;
  table?: { head: string[]; rows: string[][]; caption: string };
};
/** A page built on one thing people search. Every figure comes from a page linked on it. */
export type TopicPage = {
  slug: string; menu: string; label: string; about: string; title: string; description: string; h1: string; small: string; img: string; checked: string;
  /** the direct answer in two or three sentences, readable on its own */
  answer: string;
  facts: Array<[string, string]>;
  widget?: { kind: "parking" } | { kind: "water"; stations: Array<[string, string]>; warmAt?: number } | { kind: "countdown"; date: string; name: string };
  blocks: Block[];
  /** businesses from our directory around a point */
  near?: { title: string; lead: string; lat: number; lon: number; miles: number; cats: string[] };
  /** schema.org events on fixed dates */
  events?: Array<{ name: string; start: string; end: string; place: string; address: string; url: string; organizer: string }>;
  /** the thing the page is about, for schema.org */
  about_ld?: Record<string, unknown>;
  /** words in a question or a headline that point to this page */
  match: string; faqs: Array<[string, string]>; sources: Array<[string, string]>;
};
/** A landmark with a story we checked. lat/lon null = found by photo only, because it moves or can't be placed exactly. */
export type Landmark = { id: string; name: string; at: string; lat: number | null; lon: number | null; look: string; story: string; source: [string, string]; coin: string };
export type CityGuide = {
  /** stops of the walking guide and coin hunt; look = what the photo helper should recognize */
  landmarks?: Landmark[]; landmarksChecked?: string;
  pages?: TopicPage[];
  /** garages for the airport parking calculator: name, price per 24 hours, note; taxi = flat fare one way */
  parking?: { garages: Array<[string, number, string]>; taxi: number; url: string };
  slug: string; name: string; siteSlug: string; state: string; abbr: string; county: string; lat: number; lon: number; checked: string;
  /** false: reachable by link only, noindex, in no sitemap or menu */
  published: boolean;
  airport: [string, string];
  areas: Array<{ id: string; name: string; lat: number; lon: number; text: string }>;
  places: Place[];
  plans: Array<{ title: string; who: string; ids: string[]; note: string }>;
  transport: Row[]; cityHall: Row[]; emergency: Row[]; living: Row[];
  stats: Array<[string, string, string]>; statsUrl: string;
  traps: Array<[string, string]>; events: Row[];
  /** Normal high °F, low °F and inches of rain per month, January first, with the source page. */
  climate?: { months: Array<[number, number, number]>; best: string; url: string };
  faqs: Array<[string, string]>;
  /** Official events calendar with schema.org Event data: turns on /this-weekend. */
  calendar?: { name: string; url: string };
  weekly?: Array<{ day: number; name: string; when: string; text: string; url: string }>;
  /** Extra facts for /free: more free places, free on the right day, and what is not free after all. */
  /** tips: what to say about a free place on /free, so the guide's own text is not repeated there. */
  free?: { tips?: Record<string, string>; more: Row[]; days: Row[]; not: Array<[string, string]>; faqs: Array<[string, string]> };
  /** Facts for /cruise-parking. A price nobody publishes stays out. */
  cruise?: {
    port: string; checked: string; answer: string;
    garage: Row[]; terminals: Row[];
    /** advance prices by number of nights, as listed by the lot */
    lot: { name: string; url: string; note: string; nights: Array<[number, number, number]> };
    other: Row[]; exempt: string[]; steps: Array<[string, string]>; faqs: Array<[string, string]>;
  };
};
