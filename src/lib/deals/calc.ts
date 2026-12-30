import type { StateDeals } from "./types";

export const cents = (n: number) => Math.round(n * 100) / 100;
export const usd = (n: number) => { const x = cents(n); return `$${Number.isInteger(x) ? x : x.toFixed(2)}`; };

/** The cheapest way into the chosen places: single tickets, or one pass plus single tickets for what it does not cover. */
export function cheapest(c: NonNullable<StateDeals["calc"]>, picked: number[]) {
  if (!picked.length) return null;
  const s = [...picked].sort((a, b) => c.places[b][1] - c.places[a][1]), sum = (x: number[]) => x.reduce((n, i) => n + c.places[i][1], 0), all = sum(s);
  const ways = [{ buy: "single tickets", ticket: null as string | null, total: all, extra: [] as number[] }];
  for (const p of c.passes) {
    const inside = s.filter((i) => !p.not?.includes(i)).slice(0, p.covers), extra = s.filter((i) => !inside.includes(i));
    if (inside.length) ways.push({ buy: p.name, ticket: p.ticket, total: p.price + sum(extra), extra });
  }
  const best = ways.reduce((a, b) => (b.total < a.total - 0.004 ? b : a));
  return { ...best, total: cents(best.total), all: cents(all), saved: cents(all - best.total) };
}
