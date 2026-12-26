import crypto from "crypto";
import pool from "@/lib/db";
import { sites } from "@/config/sites";
import { ensurePaidTable } from "@/lib/paid";

/**
 * Business Spotlight bought in packs (agencies, or anyone): paid once, one place per business, used within 12 months.
 * The pack is a paid_orders row (product spotlight_pack); each place used is a spotlight order of $0 with source_info "pack:<id>".
 * The buyer has a private link instead of a login.
 */
export const SPOT_PACKS = [{ n: 5, cents: 19900 }, { n: 10, cents: 34900 }] as const;
const sig = (id: number) => crypto.createHmac("sha256", process.env.CRON_SECRET || "x").update(`spotpack:${id}`).digest("hex").slice(0, 28);
export const packToken = (id: number) => `${id}.${sig(id)}`;
export const packLink = (domain: string, id: number) => `https://${domain}/directory/agencies?k=${packToken(id)}`;

const USED = `source_info = $1 AND status NOT IN ('declined', 'refunded', 'cancelled')`;
export type Pack = { id: number; total: number; left: number; until: Date; expired: boolean; paid: boolean; used: { business: string; city: string; site_slug: string; slug: string | null }[] };
export async function packOf(token: string): Promise<Pack | null> {
  const id = Number(String(token).split(".")[0]);
  if (!Number.isInteger(id) || id < 1 || token !== packToken(id)) return null;
  await ensurePaidTable();
  const { rows } = await pool.query(`SELECT id, cents, status, COALESCE(paid_at, created_at) + interval '12 months' AS until FROM paid_orders WHERE id = $1 AND product = 'spotlight_pack'`, [id]);
  const o = rows[0], total = SPOT_PACKS.find((p) => p.cents === o?.cents)?.n || 0;
  if (!o || !total || ["refunded", "cancelled"].includes(o.status)) return null;
  const { rows: used } = await pool.query(`SELECT p.business, p.city, p.site_slug, b.slug FROM paid_orders p LEFT JOIN businesses b ON b.id = p.business_id WHERE p.source_info = $1 AND p.status NOT IN ('declined', 'refunded', 'cancelled') ORDER BY p.id`, [`pack:${id}`]);
  return { id, total, left: Math.max(0, total - used.length), until: o.until, expired: new Date(o.until).getTime() < Date.now(), paid: o.status === "published", used };
}

/** Take one place for this business. Locked, so two forms sent at once can't use the same place. */
export async function takePlace(pack: Pack, o: { site_slug: string; title: string; body: string; business: string; website: string | null; name: string; email: string; photo_url: string | null; city: string; phone: string | null; business_id: number }) {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT id FROM paid_orders WHERE id = $1 FOR UPDATE", [pack.id]);
    const { rows: n } = await c.query(`SELECT COUNT(*)::int n FROM paid_orders WHERE ${USED}`, [`pack:${pack.id}`]);
    if (n[0].n >= pack.total) { await c.query("ROLLBACK"); return null; }
    const { rows } = await c.query(
      `INSERT INTO paid_orders (site_slug, product, title, body, business, website, name, email, photo_url, cents, city, phone, business_id, status, paid_at, source_info)
       VALUES ($1,'spotlight',$2,$3,$4,$5,$6,$7,$8,0,$9,$10,$11,'paid',now(),$12) RETURNING *`,
      [o.site_slug, o.title, o.body, o.business, o.website, o.name, o.email, o.photo_url, o.city, o.phone, o.business_id, `pack:${pack.id}`]);
    await c.query("COMMIT");
    return rows[0];
  } catch (e) { await c.query("ROLLBACK").catch(() => null); throw e; } finally { c.release(); }
}

/** After payment: the pack opens and the buyer gets the private link. */
export async function openPack(o: { id: number; site_slug: string; email: string; cents: number }) {
  await pool.query(`UPDATE paid_orders SET status = 'published', published_at = now() WHERE id = $1`, [o.id]);
  const site = sites[o.site_slug], n = SPOT_PACKS.find((p) => p.cents === o.cents)?.n;
  if (!site || !process.env.RESEND_API_KEY) return;
  const { customerEmail, sendCustomer } = await import("@/lib/customer-email");
  const { Resend } = await import("resend");
  await sendCustomer(new Resend(process.env.RESEND_API_KEY), site.name, {
    to: o.email, replyTo: process.env.SUBMISSIONS_EMAIL || "ainewss2023@gmail.com", subject: `Your ${n} Business Spotlight places are ready`,
    html: customerEmail({ site: site.name, domain: site.domain, accent: site.accent, title: `Your ${n} places are ready`,
      intro: `<p>Open your private page, choose the client's state and add the business. Each one goes first in its town for 12 months and gets a profile article, labelled as sponsored.</p><p>Use the places within 12 months. Keep this link to yourself: whoever has it can use them.</p>`,
      button: { label: "Add my first client", href: packLink(site.domain, o.id) } }),
  });
}
