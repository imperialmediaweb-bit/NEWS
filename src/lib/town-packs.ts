/** Prices for a business's page in more towns. Paid once, 12 months. Pure file: used by the form, the checkout and the email. */
export const TOWN_PACKS = [
  { n: 1, cents: 1900 },
  { n: 5, cents: 7500 },
  { n: 10, cents: 12000 },
] as const;
export const MAX_TOWNS = 40;

/** The cheapest mix of packs that covers `n` towns; `covers` can be larger than `n` (4 towns cost the 5-town price). */
export function townPrice(n: number): { cents: number; covers: number; packs: number[] } {
  let best = { cents: Infinity, covers: 0, packs: [] as number[] };
  if (n <= 0) return { cents: 0, covers: 0, packs: [] };
  for (let ten = 0; ten <= Math.ceil(n / 10); ten++)
    for (let five = 0; five <= 2; five++) {
      const one = Math.max(0, n - ten * 10 - five * 5);
      const cents = ten * TOWN_PACKS[2].cents + five * TOWN_PACKS[1].cents + one * TOWN_PACKS[0].cents;
      const covers = ten * 10 + five * 5 + one;
      if (cents < best.cents || (cents === best.cents && covers > best.covers)) best = { cents, covers, packs: [ten, five, one] };
    }
  return best;
}
export const usdWhole = (cents: number) => `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;

export type TownPick = { town: string; st: string; address: string; phone: string };
const cleanAddress = (x = "") => { const a = x.replace(/[<>"|;@~\s]+/g, " ").trim().slice(0, 80); return /\d/.test(a) ? a : ""; };
/** Ten digits as (305) 555-0100; empty when it isn't a US phone number. */
export const usPhone = (x = "") => { const d = x.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, ""); return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : ""; };
/** "tampa ,fl @ 12 Bay St ~ 8135550100" → town, state, and the address and phone of a location there, if any; null when it isn't a town and a state. */
export function parseTown(raw: string, fallbackSt = ""): TownPick | null {
  const [head, tel = ""] = String(raw).split("~");
  const [place, at = ""] = head.split("@");
  const m = place.replace(/\s+/g, " ").trim().match(/^([A-Za-z][A-Za-z .'’-]{1,48}?)(?:\s*,\s*([A-Za-z]{2}))?$/);
  if (!m) return null;
  const st = (m[2] || fallbackSt).toUpperCase();
  if (!st) return null;
  const town = m[1] === m[1].toLowerCase() || m[1] === m[1].toUpperCase() ? m[1].toLowerCase().replace(/(^|[\s'’-])([a-z])/g, (_, a, c) => a + c.toUpperCase()) : m[1];
  return { town: town.trim(), st, address: cleanAddress(at), phone: usPhone(tel) };
}
export const townLine = (t: { town: string; st: string; address?: string; phone?: string }) => {
  const a = cleanAddress(t.address), p = usPhone(t.phone);
  return `${t.town}, ${t.st}${a ? ` @ ${a}` : ""}${p ? ` ~ ${p}` : ""}`;
};
/** The same line for people: "Miami, FL: 12 Bay St, (305) 555-0100". */
export const townText = (line: string) => { const t = parseTown(line); return t ? `${t.town}, ${t.st}${t.address || t.phone ? `: ${[t.address, t.phone].filter(Boolean).join(", ")}` : ""}` : line; };
