import crypto from "crypto";
import pool from "@/lib/db";

/**
 * Photos from customers on a listing. Nothing is shown until the owner (from a
 * signed link in the email we send) or the admin approves it; a photo can also
 * be rejected. Stored on R2 as resized WebP; EXIF (location) is stripped.
 */
let ready: Promise<unknown> | null = null;
export function photoSchema() {
  ready ??= pool.query(`
    CREATE TABLE IF NOT EXISTS customer_photos (
      id SERIAL PRIMARY KEY, business_id INT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      url TEXT NOT NULL, caption TEXT, author TEXT NOT NULL, email TEXT NOT NULL,
      status VARCHAR(12) NOT NULL DEFAULT 'pending', ip_hash TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS customer_photos_biz ON customer_photos (business_id, status);
  `).catch((e) => { ready = null; throw e; });
  return ready;
}
export const photoSig = (id: number, act: string) => crypto.createHmac("sha256", process.env.CRON_SECRET || "x").update(`cphoto:${act}:${id}`).digest("hex").slice(0, 24);
export type CPhoto = { id: number; url: string; caption: string | null; author: string };
export async function approvedPhotos(businessId: number, limit = 12): Promise<CPhoto[]> {
  await photoSchema();
  const { rows } = await pool.query<CPhoto>(`SELECT id, url, caption, split_part(author, ' ', 1) AS author FROM customer_photos WHERE business_id = $1 AND status = 'approved' ORDER BY created_at DESC LIMIT $2`, [businessId, limit]).catch(() => ({ rows: [] as CPhoto[] }));
  return rows;
}
