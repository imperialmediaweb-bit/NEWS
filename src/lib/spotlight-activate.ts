import pool from "@/lib/db";
import { applyClaim } from "@/lib/directory";

/** A paid Spotlight: the listing upgrades now, with the owner's fields (paying counts as proof of ownership); the article goes live in 24 hours unless declined. */
export async function activateSpotlight(o: { id: number; business_id: number; product: string; email: string; photo_url: string | null; website: string | null }, claimId: number, welcome = true) {
  await pool.query("UPDATE paid_orders SET auto_publish_at = now() + interval '24 hours' WHERE id = $1", [o.id]);
  if (claimId) await applyClaim(claimId, welcome).catch(() => null);
  await pool.query(
    `UPDATE businesses SET tier = $2, tier_until = now() + interval '12 months', claimed = TRUE, status = 'active',
            owner_email = COALESCE(owner_email, $3), photo_url = COALESCE($4, photo_url), website = COALESCE($5, website), updated_at = now()
      WHERE id = $1`,
    [o.business_id, o.product, o.email, o.photo_url, o.website]
  ).catch(() => null);
}
