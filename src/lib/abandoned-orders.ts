import crypto from "crypto";
import pool from "@/lib/db";
import { sites } from "@/config/sites";
import { PRODUCTS, type Product } from "@/lib/paid";
import { Resend } from "resend";
import { sendCustomer, customerEmail } from "@/lib/customer-email";
import { isBotSubmitter } from "@/lib/bot-submitter";

/**
 * One reminder for an order that was filled in but never paid: 1 to 48 hours
 * after it was started, once per order and once per email a week. The link
 * opens a fresh checkout for the same order (the first one has expired), so the
 * buyer does not type everything again. Monthly listings and agency orders are left out.
 */
let ready: Promise<unknown> | null = null;
function schema() {
  ready ??= pool.query(`ALTER TABLE paid_orders ADD COLUMN IF NOT EXISTS reminded_at TIMESTAMPTZ`).catch((e) => { ready = null; throw e; });
  return ready;
}

export const resumeSig = (id: number) => crypto.createHmac("sha256", process.env.CRON_SECRET || "x").update(`resume:${id}`).digest("hex").slice(0, 24);

type Row = { id: number; site_slug: string; product: string; title: string; email: string; name: string; cents: number };

export async function remindAbandoned(limit = 10): Promise<number> {
  if (!process.env.RESEND_API_KEY) return 0;
  await schema();
  const { rows } = await pool.query<Row>(`
    SELECT o.id, o.site_slug, o.product, o.title, o.email, o.name, o.cents FROM paid_orders o
     WHERE o.status = 'awaiting_payment' AND o.reminded_at IS NULL AND o.cents > 0
       AND o.created_at BETWEEN now() - interval '48 hours' AND now() - interval '1 hour'
       AND o.product <> 'listing' AND o.product NOT LIKE 'guide\\_%' AND COALESCE(o.source_info, '') NOT LIKE 'agency:%'
       -- not if the same person paid for something since, or was reminded this week
       AND NOT EXISTS (SELECT 1 FROM paid_orders p WHERE lower(p.email) = lower(o.email) AND p.status <> 'awaiting_payment' AND p.created_at >= o.created_at)
       AND NOT EXISTS (SELECT 1 FROM paid_orders r WHERE lower(r.email) = lower(o.email) AND r.reminded_at > now() - interval '7 days')
     ORDER BY o.created_at LIMIT $1`, [limit]).catch(() => ({ rows: [] as Row[] }));
  let n = 0;
  for (const o of rows) {
    const { rowCount } = await pool.query(`UPDATE paid_orders SET reminded_at = now() WHERE id = $1 AND reminded_at IS NULL`, [o.id]);
    if (!rowCount || isBotSubmitter(o.email)) continue;
    const site = sites[o.site_slug];
    if (!site) continue;
    const e = (x: string) => x.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);
    const what = PRODUCTS[o.product as Product]?.name || "order";
    const link = `https://${site.domain}/api/paid/resume?o=${o.id}&s=${resumeSig(o.id)}`;
    await sendCustomer(new Resend(process.env.RESEND_API_KEY), site.name, {
      to: o.email, replyTo: process.env.SUBMISSIONS_EMAIL || "ainewss2023@gmail.com",
      subject: `Your ${what.toLowerCase()} for ${site.name} is saved`,
      html: customerEmail({
        site: site.name, domain: site.domain, accent: site.accent,
        title: "Your text is saved",
        intro: `<p>Hello${o.name ? ` ${e(o.name.split(" ")[0])}` : ""},</p><p>You started a <b>${e(what.toLowerCase())}</b> on ${e(site.name)}: <i>“${e(o.title)}”</i>. The payment wasn't completed, so nothing was published or charged. Everything you wrote is saved; one click takes you back to the payment (${e(`$${(o.cents / 100).toFixed(0)}`)}).</p>`,
        button: { label: "Finish and publish ›", href: link },
        body: `<p>Once paid, it usually goes live within 30 minutes and you get the link by email. Questions or a problem with the payment? Just reply to this email.</p>`,
      }),
    }).then(() => n++).catch(() => null);
  }
  return n;
}
