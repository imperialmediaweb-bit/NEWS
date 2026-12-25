import pool from "@/lib/db";
import { nominees, results, rcPhase, RC_MIN_LISTED } from "@/lib/readers-choice";

/**
 * Readers' Choice award plaque: which honour a business can truthfully show, and whether it bought one.
 * Nominee = it is in a contest (a town and field with enough businesses). Winner/finalist only once
 * results are out, from the real vote count. Never more than the facts.
 */
export type PlaqueTier = "winner" | "finalist" | "nominee";
export const TIER_LABEL: Record<PlaqueTier, string> = { winner: "Winner", finalist: "Finalist", nominee: "Official Nominee" };

export async function plaqueTier(site: string, b: { id: number; city_slug: string; category: string }): Promise<PlaqueTier | null> {
  if (!b.city_slug || !b.category) return null;
  const list = await nominees(site, b.city_slug, b.category).catch(() => []);
  if (list.length < RC_MIN_LISTED || !list.some((n) => n.id === b.id)) return null;
  if (rcPhase() === "results") {
    const r = results(list);
    if (r.winner?.id === b.id) return "winner";
    if (r.finalists.some((f) => f.id === b.id)) return "finalist";
  }
  return "nominee";
}

/** The plaque products this business has paid for: 'badge' (digital), 'print' (print plaque + badge). */
export async function plaquePaid(businessId: number): Promise<{ badge: boolean; print: boolean }> {
  const { rows } = await pool.query<{ product: string }>(
    `SELECT DISTINCT product FROM paid_orders WHERE business_id = $1 AND product IN ('plaque_badge','plaque_print','spotlight_bundle') AND status NOT IN ('awaiting_payment','cancelled','refunded')`, [businessId]
  ).catch(() => ({ rows: [] as { product: string }[] }));
  const print = rows.some((r) => r.product === "plaque_print" || r.product === "spotlight_bundle");
  return { print, badge: print || rows.some((r) => r.product === "plaque_badge") };
}
