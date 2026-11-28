import crypto from "crypto";
import pool from "@/lib/db";
import { sites } from "@/config/sites";
import { ensureOrdersSchema } from "@/lib/orders-schema";

/**
 * After a single-paper press release or sponsored story, the customer is
 * offered the same text on all the other state papers for the network price
 * minus what they already paid ($149 - $49 = $100). One email, 2 days after
 * publication. Paid through Stripe; the webhook turns it into a network order
 * that the existing order publisher spreads across the network, skipping the
 * paper where it already ran.
 */
export const NETWORK_CENTS = Number(process.env.PRICE_NETWORK_CENTS || 14900);

export const upgradeSig = (id: number) => crypto.createHmac("sha256", process.env.CRON_SECRET || "x").update(`upgrade:${id}`).digest("hex").slice(0, 24);

let ready: Promise<unknown> | null = null;
function schema() {
  ready ??= pool.query(`ALTER TABLE paid_orders ADD COLUMN IF NOT EXISTS upgrade_offered_at TIMESTAMPTZ; ALTER TABLE paid_orders ADD COLUMN IF NOT EXISTS upgraded_order_id INT`).catch(() => { ready = null; });
  return ready;
}

export async function sendUpgradeOffers(limit = 10): Promise<number> {
  if (!process.env.RESEND_API_KEY) return 0;
  await schema();
  const { rows } = await pool.query(`
    SELECT * FROM paid_orders WHERE product IN ('press_release', 'sponsored', 'featured') AND status = 'published' AND cents > 0 AND cents < $1
       AND upgrade_offered_at IS NULL AND upgraded_order_id IS NULL AND published_at < now() - interval '2 days' AND published_at > now() - interval '30 days'
     LIMIT $2`, [NETWORK_CENTS, limit]).catch(() => ({ rows: [] }));
  let n = 0;
  for (const o of rows) {
    await pool.query(`UPDATE paid_orders SET upgrade_offered_at = now() WHERE id = $1`, [o.id]);
    const site = sites[o.site_slug];
    if (!site || !o.email) continue;
    const price = `$${((NETWORK_CENTS - o.cents) / 100).toFixed(0)}`;
    const link = `https://${site.domain}/api/paid/upgrade?o=${o.id}&s=${upgradeSig(o.id)}`;
    const { Resend } = await import("resend");
    const { customerEmail } = await import("@/lib/customer-email");
    const e = (x: string) => String(x || "").replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c]!);
    await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: `${site.name} <contact@alabama-express.com>`, to: o.email, replyTo: process.env.SUBMISSIONS_EMAIL || "ainewss2023@gmail.com",
      subject: `Publishing in other states too?`,
      html: customerEmail({
        site: site.name, domain: site.domain, accent: site.accent,
        title: "Working in other states too?",
        intro: `<p>Hello ${e(o.name)},</p><p>Thank you again for publishing <b>${e(o.title)}</b> on ${e(site.name)}.</p><p>Just so you know: if your firm also works in other states, you can publish the same release on their local news sites too. Our network has one in every U.S. state (Illinois Express, Texas Express, Kansas Express and so on).</p><p>If it's useful, we can send this release to <b>all our other state news sites</b> for <b>${price}</b>: we credit the $${(o.cents / 100).toFixed(0)} you already paid, nothing to fill in again, and you get a report with every link.</p>`,
        button: { label: `Publish in every state for ${price}`, href: link },
        body: `<p style="font-size:14px;color:#6b7280">Or publish a single state at any time for $${(o.cents / 100).toFixed(0)} on that state's site. This is the only email we'll send about it; the offer is valid for 14 days.</p>`,
      }),
    }).catch(() => null);
    n++;
  }
  return n;
}

/** Paid: create the network order from the original text, skipping the paper where it already ran. */
export async function fulfilUpgrade(paidOrderId: number): Promise<number | null> {
  await schema();
  await ensureOrdersSchema();
  const { rows } = await pool.query(`SELECT * FROM paid_orders WHERE id = $1 AND upgraded_order_id IS NULL`, [paidOrderId]);
  const o = rows[0];
  if (!o) return null;
  const site = sites[o.site_slug];
  const { rows: ord } = await pool.query(
    `INSERT INTO orders (client, email, client_url, package, price, currency, paid, title, material, notes, status, token, pace_per_run, pace_every_minutes, next_publish_at)
     VALUES ($1,$2,$3,'Network campaign (upgrade)',$4,'USD',TRUE,$5,$6,$7,'publishing',$8,10,30,now()) RETURNING id`,
    [String(o.business || o.name).slice(0, 200), o.email, o.website || `https://${site?.domain}/${o.article_slug}`, NETWORK_CENTS / 100, o.title, o.body,
     `Upgrade of paid order #${o.id} from ${o.site_slug} (credited $${(o.cents / 100).toFixed(0)})`, crypto.randomBytes(16).toString("hex")]);
  const orderId = ord[0].id as number;
  // the paper where it already ran counts as placed, so it is not published twice
  await pool.query(`INSERT INTO order_placements (order_id, site_slug, url) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`, [orderId, o.site_slug, `https://${site?.domain}/${o.article_slug}`]);
  await pool.query(`UPDATE paid_orders SET upgraded_order_id = $2 WHERE id = $1`, [o.id, orderId]);
  return orderId;
}
