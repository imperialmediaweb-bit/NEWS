import pool from "@/lib/db";

/**
 * Free badges an owner ticks on their listing ("Family owned", "Se habla
 * español"...). Self-declared, so they are labelled "from the owner" on the
 * listing and only claimed (owner-confirmed) listings show them.
 */
export const BADGES = [
  ["family", "👪", "Family owned"],
  ["veteran", "🎖️", "Veteran owned"],
  ["women", "👩", "Women owned"],
  ["spanish", "🗣️", "Se habla español"],
  ["licensed", "📜", "Licensed & insured"],
  ["free-estimates", "📝", "Free estimates"],
  ["same-day", "⚡", "Same-day service"],
  ["emergency", "🚨", "24/7 emergency"],
  ["cards", "💳", "Takes cards"],
  ["parking", "🅿️", "Free parking"],
  ["wheelchair", "♿", "Wheelchair accessible"],
  ["pets", "🐾", "Pet friendly"],
  ["kids", "🧸", "Kid friendly"],
  ["delivery", "🚚", "Delivery"],
  ["online-booking", "📅", "Book online"],
  ["eco", "🌿", "Eco-friendly"],
] as const;
export type BadgeKey = (typeof BADGES)[number][0];
export const badgeOf = (k: string) => BADGES.find((b) => b[0] === k);
export const badgesFor = (b: { badges?: string[] | null; claimed?: boolean }) => (b.claimed ? (b.badges || []).map(badgeOf).filter(Boolean) as (typeof BADGES)[number][] : []);

let ready: Promise<unknown> | null = null;
export function badgeSchema() {
  ready ??= pool.query(`ALTER TABLE businesses ADD COLUMN IF NOT EXISTS badges TEXT[]`).catch((e) => { ready = null; throw e; });
  return ready;
}
