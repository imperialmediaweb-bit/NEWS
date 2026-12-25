import pool from "@/lib/db";
import { ensurePaidTable } from "@/lib/paid";

/**
 * Paid spots inside a city guide, bought at /guide/{city}/advertise and live from the moment of payment:
 *   guide_sponsor  one per guide, monthly subscription: the strip under the planner and the one by the assistant
 *   guide_casino   the same single sponsor spot for a licensed local casino; status 'paid' waits for the owner's approval, 'published' is live
 *   guide_stop     a business as a stop of the coin hunt with its own coupon, monthly subscription
 *   guide_banner_3 / guide_banner_7  the banner spots further down, in rotation
 * An order keeps the guide's slug in listing_category. Every spot is labelled Sponsored.
 */
export type GuideAd = { id: number; business: string; line: string; url: string; img: string | null; casino?: boolean };
const COLS = `id, business, title AS line, website AS url, photo_url AS img`;
export const HOLD_MIN = 31; // a checkout in progress keeps the single sponsor spot this long

export async function guideSponsor(site: string, guide: string): Promise<GuideAd | null> {
  await ensurePaidTable();
  const { rows } = await pool.query<GuideAd>(
    `SELECT ${COLS}, product = 'guide_casino' AS casino FROM paid_orders WHERE ((product = 'guide_sponsor' AND status = 'paid') OR (product = 'guide_casino' AND status = 'published')) AND site_slug = $1 AND listing_category = $2 ORDER BY paid_at LIMIT 1`, [site, guide]);
  return rows[0] || null;
}

/** A casino sponsor stays off the pages made for children. */
export const sponsorFor = (ad: GuideAd | null, page: string) => (ad?.casino && /explore|kid|famil/.test(page) ? null : ad);

/** Who holds the sponsor spot now: a paying sponsor (also a casino waiting for approval), or someone else's open checkout. */
export async function sponsorTaken(site: string, guide: string, email = ""): Promise<"sold" | "held" | null> {
  if (await guideSponsor(site, guide)) return "sold";
  const waiting = await pool.query("SELECT 1 FROM paid_orders WHERE product = 'guide_casino' AND status = 'paid' AND site_slug = $1 AND listing_category = $2 LIMIT 1", [site, guide]);
  if (waiting.rowCount) return "sold";
  const { rowCount } = await pool.query(
    `SELECT 1 FROM paid_orders WHERE product IN ('guide_sponsor','guide_casino') AND status = 'awaiting_payment' AND stripe_session IS NOT NULL AND site_slug = $1 AND listing_category = $2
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

export type StopInfo = { address: string; lat: number; lon: number; offer: string; terms: string };
export type PaidStop = GuideAd & StopInfo;
export const MAX_STOPS = 20;

/** Businesses that pay to be a stop of the coin hunt. */
export async function guideStops(site: string, guide: string): Promise<PaidStop[]> {
  await ensurePaidTable();
  const { rows } = await pool.query<GuideAd & { stop_info: StopInfo }>(
    `SELECT ${COLS}, stop_info FROM paid_orders WHERE product = 'guide_stop' AND status = 'paid' AND stop_info IS NOT NULL AND site_slug = $1 AND listing_category = $2 ORDER BY paid_at LIMIT ${MAX_STOPS}`, [site, guide]);
  return rows.map(({ stop_info, ...x }) => ({ ...x, ...stop_info }));
}

/** Coordinates of a street address, from the US Census geocoder. undefined = the service didn't answer. */
export async function geocode(address: string): Promise<{ lat: number; lon: number; found: string } | null | undefined> {
  try {
    const r = await fetch(`https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?benchmark=Public_AR_Current&format=json&address=${encodeURIComponent(address)}`, { signal: AbortSignal.timeout(12000), cache: "no-store" });
    if (!r.ok) return undefined;
    const m = (await r.json())?.result?.addressMatches?.[0];
    return m ? { lat: Number(m.coordinates.y), lon: Number(m.coordinates.x), found: String(m.matchedAddress) } : null;
  } catch { return undefined; }
}
