import pool from "@/lib/db";

/**
 * Directory banners (separate from the newspaper's top banner): paid businesses only, one picked at
 * random per view. Bought for 3 or 7 days; a Spotlight, Spotlight+Homepage or package also gets 7 days
 * from its payment. Shown in the business's own town; the guide's front page shows any town.
 */
export type DirBanner = { name: string; slug: string; city: string; category: string; line: string | null; logo_url: string | null; photo_url: string | null };

export async function pickBanner(site: string, o: { city?: string; excludeId?: number; excludeCategory?: string } = {}): Promise<DirBanner | null> {
  const args: unknown[] = [site];
  let where = "";
  if (o.city) { args.push(o.city); where += ` AND b.city_slug = $${args.length}`; }
  if (o.excludeId) { args.push(o.excludeId); where += ` AND b.id <> $${args.length}`; }
  if (o.excludeCategory) { args.push(o.excludeCategory); where += ` AND b.category <> $${args.length}`; }
  const { rows } = await pool.query<DirBanner>(
    `SELECT b.name, b.slug, b.city, b.category, o.line, b.logo_url, b.photo_url FROM (
       SELECT business_id, CASE WHEN product LIKE 'dir_banner%' THEN title END AS line FROM paid_orders
        WHERE site_slug = $1 AND business_id IS NOT NULL AND status NOT IN ('awaiting_payment','cancelled','refunded') AND (
              (product = 'dir_banner_3' AND paid_at > now() - interval '3 days')
           OR (product IN ('dir_banner_7','spotlight','spotlight_home','spotlight_bundle') AND paid_at > now() - interval '7 days'))
     ) o JOIN businesses b ON b.id = o.business_id
     WHERE b.status = 'active' ${where}
     ORDER BY random() LIMIT 1`, args
  ).catch(() => ({ rows: [] as DirBanner[] }));
  return rows[0] || null;
}
