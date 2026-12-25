/** The badge list, safe for client components (no database import). */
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

