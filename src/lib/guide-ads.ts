import pool from "@/lib/db";
import { ensurePaidTable } from "@/lib/paid";

/**
 * Paid spots inside a city guide, bought at /guide/{city}/advertise and live from the moment of payment:
 *   guide_sponsor  one per guide, monthly subscription: the strip under the planner and the one by the assistant
 *   guide_banner_3 / guide_banner_7  the banner spots further down, in rotation
 * An order keeps the guide's slug in listing_category. Every spot is labelled Sponsored.
 */
export type GuideAd = { id: number; business: string; line: string; url: string; img: string | null };
const COLS = `id, business, title AS line, website AS url, photo_url AS img`;
export const HOLD_MIN = 31; // a checkout in progress keeps the single sponsor spot this long

export async function guideSponsor(site: string, guide: string): Promise<GuideAd | null> {
  await ensurePaidTable();
  const { rows } = await pool.query<GuideAd>(
    `SELECT ${COLS} FROM paid_orders WHERE product = 'guide_sponsor' AND status = 'paid' AND site_slug = $1 AND listing_category = $2 ORDER BY paid_at LIMIT 1`, [site, guide]);
  return rows[0] || null;
}

/** Who holds the sponsor spot now: a paying sponsor, or someone else's open checkout. */
export async function sponsorTaken(site: string, guide: string, email = ""): Promise<"sold" | "held" | null> {
  if (await guideSponsor(site, guide)) return "sold";
  const { rowCount } = await pool.query(
    `SELECT 1 FROM paid_orders WHERE product = 'guide_sponsor' AND status = 'awaiting_payment' AND stripe_session IS NOT NULL AND site_slug = $1 AND listing_category = $2
        AND created_at > now() - make_interval(mins => $3) AND lower(email) <> lower($4) LIMIT 1`, [site, guide, HOLD_MIN, email]);
  return rowCount ? "held" : null;
}

export async function guideBanners(site: string, guide: string, n: number): Promise<GuideAd[]> {
  await ensurePaidTable();
  const { rows } = await pool.query<GuideAd>(
    `SELECT ${COLS} FROM paid_orders WHERE site_slug = $1 AND listing_category = $2 AND status = 'paid'
        AND ((product = 'guide_banner_3' AND paid_at > now() - interval '3 days') OR (product = 'guide_banner_7' AND paid_at > now() - interval '7 days'))
      ORDER BY random() LIMIT $3`, [site, guide, n]);
  return rows;
}
