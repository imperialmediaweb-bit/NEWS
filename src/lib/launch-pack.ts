import pool from "@/lib/db";
import { dirSchema, uniqueSlug } from "@/lib/directory";
import { slugOf } from "@/lib/topic-page";

/**
 * Launch pack (press release + 12 months of Spotlight): after payment the
 * company's listing in the guide is found (same paper, same name, same town)
 * or created, then upgraded to Spotlight for 12 months and tied to the order,
 * so the release and the listing link to each other.
 */
export async function activateLaunchPack(o: { id: number; site_slug: string; business: string | null; city: string | null; website: string | null; phone: string | null; email: string; photo_url: string | null; addon_spotlight: string | null }) {
  if (!o.addon_spotlight || !o.business || !o.city) return null;
  await dirSchema();
  const citySlug = slugOf(o.city);
  const { rows: found } = await pool.query(
    `SELECT id FROM businesses WHERE site_slug = $1 AND lower(name) = lower($2) AND city_slug = $3 ORDER BY claimed DESC, id LIMIT 1`,
    [o.site_slug, o.business, citySlug]);
  let id = found[0]?.id as number | undefined;
  if (!id) {
    const slug = await uniqueSlug(o.site_slug, o.business, citySlug);
    const { rows } = await pool.query(
      `INSERT INTO businesses (site_slug, slug, name, category, city, city_slug, phone, website, photo_url, owner_email, source, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'owner','active') RETURNING id`,
      [o.site_slug, slug, o.business.slice(0, 160), o.addon_spotlight, o.city, citySlug, o.phone, o.website, o.photo_url, o.email]);
    id = rows[0].id as number;
  }
  await pool.query(
    `UPDATE businesses SET tier = 'spotlight', tier_until = GREATEST(coalesce(tier_until, now()), now()) + interval '12 months', claimed = TRUE, status = 'active',
            owner_email = COALESCE(owner_email, $2), website = COALESCE(website, $3), photo_url = COALESCE(photo_url, $4), updated_at = now()
      WHERE id = $1`, [id, o.email, o.website, o.photo_url]);
  await pool.query(`UPDATE paid_orders SET business_id = $2 WHERE id = $1`, [o.id, id]);
  return id;
}
