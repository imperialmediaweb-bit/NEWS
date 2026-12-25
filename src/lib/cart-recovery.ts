import crypto from "crypto";
import pool from "@/lib/db";
import { sites } from "@/config/sites";

/**
 * Abandoned checkouts: one friendly email, 24h after someone started paying and didn't finish.
 * Only once per order, never if the same email paid for anything since, at most 20 per run.
 * The button reopens payment with a fresh Stripe session (the old one has expired by then).
 */
export const resumeToken = (id: number) =>
  crypto.createHmac("sha256", process.env.CRON_SECRET || "resume").update(`resume:${id}`).digest("hex").slice(0, 32);

export function resumeOk(id: number, t: string) {
  const a = Buffer.from(resumeToken(id)), b = Buffer.from(String(t || ""));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const esc = (s: string) => s.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);

export async function sendCartReminders(): Promise<number> {
  if (!process.env.RESEND_API_KEY || process.env.CART_REMINDERS === "0") return 0;
  await pool.query("ALTER TABLE paid_orders ADD COLUMN IF NOT EXISTS reminded_at TIMESTAMPTZ");
  const { rows } = await pool.query(
    `SELECT o.* FROM paid_orders o
      WHERE o.status = 'awaiting_payment' AND o.reminded_at IS NULL AND o.stripe_session IS NOT NULL AND o.cents > 0
        AND o.product NOT IN ('guide_sponsor','guide_casino','guide_stop') -- monthly: the reminder's button opens a one-time payment
        AND o.created_at < now() - interval '24 hours' AND o.created_at > now() - interval '7 days'
        AND NOT EXISTS (SELECT 1 FROM paid_orders p WHERE lower(p.email) = lower(o.email) AND p.id <> o.id
                          AND (p.status <> 'awaiting_payment' OR p.reminded_at IS NOT NULL))
      ORDER BY o.id DESC LIMIT 20`
  );
  if (!rows.length) return 0;
  const { Resend } = await import("resend");
  const { customerEmail, sendCustomer } = await import("@/lib/customer-email");
  const { PRODUCTS } = await import("@/lib/paid");
  const resend = new Resend(process.env.RESEND_API_KEY);
  const seen = new Set<string>();
  let sent = 0;
  for (const o of rows) {
    const em = String(o.email).toLowerCase();
    // mark first, so a failure never turns into a second email
    await pool.query("UPDATE paid_orders SET reminded_at = now() WHERE id = $1", [o.id]);
    if (seen.has(em)) continue;
    seen.add(em);
    const site = sites[o.site_slug];
    if (!site) continue;
    const what = (PRODUCTS as Record<string, { name: string }>)[o.product]?.name || "order";
    const link = `https://${site.domain}/api/paid/resume?id=${o.id}&t=${resumeToken(o.id)}`;
    await sendCustomer(resend, site.name, {
      to: o.email,
      replyTo: process.env.SUBMISSIONS_EMAIL || "ainewss2023@gmail.com",
      subject: `${site.name}: your ${what.toLowerCase()} is saved – ${o.title}`.slice(0, 180),
      html: customerEmail({
        site: site.name, domain: site.domain, accent: site.accent,
        title: "Your order is saved",
        intro: `<p>Hello ${esc(o.name || "")},</p><p>You started a <b>${esc(what)}</b> on ${esc(site.name)} but the payment wasn't finished. Everything you wrote is saved: <b>${esc(o.title)}</b>.</p><p>You can complete it in one step, nothing to fill in again.</p>`,
        button: { label: `Finish my order – $${(o.cents / 100).toFixed(0)}`, href: link },
        body: `<p style="font-size:14px;color:#6b7280">If you changed your mind, just ignore this email. We won't send another one.</p>`,
      }),
    }).catch(() => null);
    sent++;
  }
  return sent;
}
