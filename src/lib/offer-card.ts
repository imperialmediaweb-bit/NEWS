import type { PartnerOffer } from "@/lib/cj";

/** What the browser gets. The code and the size of the discount are packed, so neither can be read on the page before the reader uncovers it. */
export type OfferCard = { id: string; seller: string; title: string; /** title without the figure, and the packed figure and full title, when there is a discount to scratch */ hidden: { before: string; after: string; amount: string; title: string } | null; pack: string | null; url: string; ends: string | null; stub: string; proof: string | null; why?: string };

const STUB: Record<string, string> = { stay: "Stay", tours: "See", cars: "Drive", parking: "Park", flights: "Fly", cruise: "Sail", transfer: "Ride", luggage: "Bags" };
const pack = (s: string) => Buffer.from(s, "utf8").toString("base64");
export function toCard(o: PartnerOffer): OfferCard {
  // there is only something to scratch when the seller's own title says "off" or "save"
  const m = o.title.match(/(\d{1,2}%|\$\d{1,4})\s*(?:off|discount)\b/i) || o.title.match(/\bsave\s+(?:up to\s+)?(\d{1,2}%|\$\d{1,4})/i);
  const upTo = m && new RegExp(`up to\\s+${m[1].replace("$", "\\$")}`, "i").test(o.title);
  // a title that repeats the figure, or has a second one, is shown whole: hiding only half of it would mislead
  const hide = m && (o.title.match(/\d+%|\$\d+/g) || []).length === 1 ? m[1] : null, at = hide ? o.title.indexOf(hide) : -1;
  return {
    id: o.id, seller: o.advertiser, title: hide ? "" : o.title, pack: o.code ? pack(o.code) : null,
    hidden: hide ? { before: o.title.slice(0, at), after: o.title.slice(at + hide.length), amount: pack(`${upTo ? "Up to " : ""}${hide} off`), title: pack(o.title) } : null, url: o.url, ends: o.ends_at ? new Date(o.ends_at).toISOString() : null,
    stub: STUB[o.program] || "Offer",
    proof: o.worked >= 3 && o.worked > o.failed ? `Worked for ${o.worked} readers in the last 30 days` : o.failed >= 3 && o.failed > o.worked ? "Some readers say this code failed" : null,
  };
}
