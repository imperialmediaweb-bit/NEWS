import { florida } from "./florida";
import type { StateDeals, Ticket } from "./types";

const DEALS: Record<string, StateDeals> = { "florida-express": florida };
export const dealsFor = (site: string): StateDeals | null => DEALS[site] || null;

export const pct = (t: Ticket) => (t.was ? Math.round(100 * (1 - t.now / t.was)) : 0);
/** Biggest saving first; what a seller pays us plays no part. */
export const ranked = (d: StateDeals) => [...d.tickets].sort((a, b) => pct(b) - pct(a));
export { usd } from "./calc";
