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
export type CityGuide = {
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
  free?: { more: Row[]; days: Row[]; not: Array<[string, string]>; faqs: Array<[string, string]> };
  /** Facts for /cruise-parking. A price nobody publishes stays out. */
  cruise?: {
    port: string; checked: string; answer: string;
    garage: Row[]; terminals: Row[];
    /** advance prices by number of nights, as listed by the lot */
    lot: { name: string; url: string; note: string; nights: Array<[number, number, number]> };
    other: Row[]; exempt: string[]; steps: Array<[string, string]>; faqs: Array<[string, string]>;
  };
};
