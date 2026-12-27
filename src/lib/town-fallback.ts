import { notFound, redirect } from "next/navigation";
import pool from "@/lib/db";

/**
 * A town page's sub-page has nothing to show (no business in that field, no hours on file, too few
 * for a contest): send the reader to the town itself when the paper has it, a real 404 otherwise.
 * Temporary, because the sub-page appears as soon as a business is listed there.
 */
export async function toTownOr404(site: string, city: string, to = `/directory/${encodeURIComponent(city)}`): Promise<never> {
  const { rows } = await pool.query(`SELECT 1 FROM businesses WHERE site_slug = $1 AND city_slug = $2 AND status = 'active' LIMIT 1`, [site, city]);
  if (rows.length) redirect(to);
  notFound();
}
