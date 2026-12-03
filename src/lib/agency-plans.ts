import crypto from "crypto";
import pool from "@/lib/db";

/**
 * Monthly plans for PR agencies, paid by card through Stripe (subscription, cancel any time).
 * After payment the agency gets a private link to its submit page: it picks the paper from the
 * 50, sends the release, and it goes live by itself like any paid release (counted per month).
 */
export type AgencyPlan = { id: string; name: string; cents: number; quota: number; short: string; points: string[]; popular?: boolean };

export const AGENCY_PLANS: AgencyPlan[] = [
  {
    id: "agency5", name: "Agency 5", cents: 9900, quota: 5, short: "5 releases a month on any of the 50 papers",
    points: ["5 articles a month (press releases or sponsored stories)", "Each article is published on one newspaper you pick, in any of the 50 states", "You pay about $20 per article instead of $49"],
  },
  {
    id: "agency10", name: "Agency 10", cents: 16900, quota: 10, short: "10 releases a month on any of the 50 papers", popular: true,
    points: ["10 articles a month (press releases or sponsored stories)", "Each article is published on one newspaper you pick, in any of the 50 states", "You pay about $17 per article instead of $49"],
  },
  {
    id: "agency15", name: "Agency 15", cents: 22900, quota: 15, short: "15 releases a month on any of the 50 papers",
    points: ["15 articles a month (press releases or sponsored stories)", "Each article is published on one newspaper you pick, in any of the 50 states", "You pay about $15 per article instead of $49"],
  },
];

export const agencyPlan = (id: string) => AGENCY_PLANS.find((p) => p.id === id);

let ready: Promise<unknown> | null = null;
export function ensureAgencyTable() {
  ready ??= pool.query(`CREATE TABLE IF NOT EXISTS agency_subs (
      id SERIAL PRIMARY KEY, email TEXT NOT NULL, agency TEXT NOT NULL, plan VARCHAR(20) NOT NULL,
      site_slug VARCHAR(100), stripe_subscription TEXT UNIQUE, status VARCHAR(20) NOT NULL DEFAULT 'active',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now())`)
    .then(() => pool.query(`ALTER TABLE agency_subs ADD COLUMN IF NOT EXISTS reminded_month TEXT`))
    .catch((e) => { ready = null; throw e; });
  return ready;
}

/** Private key of an agency's submit link (no login: the link from the welcome email is the key). */
export const agencyToken = (id: number) =>
  crypto.createHmac("sha256", process.env.CRON_SECRET || "agency").update(`agency:${id}`).digest("hex").slice(0, 32);

export const agencyLink = (domain: string, id: number) => `https://${domain}/agency-plans/submit?a=${id}&t=${agencyToken(id)}`;

export type AgencySub = { id: number; email: string; agency: string; plan: string; site_slug: string | null; status: string };

/** The agency behind a submit link, if the key is right; with how many releases it has sent this month. */
export async function agencyFromLink(a: string | null | undefined, t: string | null | undefined): Promise<(AgencySub & { used: number }) | null> {
  const id = Number(a);
  if (!id || !t || t.length !== 32) return null;
  const want = agencyToken(id);
  if (!crypto.timingSafeEqual(Buffer.from(want), Buffer.from(t))) return null;
  await ensureAgencyTable();
  const { rows } = await pool.query<AgencySub>(`SELECT id, email, agency, plan, site_slug, status FROM agency_subs WHERE id = $1`, [id]);
  if (!rows[0]) return null;
  const used = await agencyUsed(id);
  return { ...rows[0], used };
}

/** Releases sent this calendar month (UTC). */
export async function agencyUsed(id: number): Promise<number> {
  const { rows } = await pool.query<{ n: number }>(
    `SELECT COUNT(*)::int n FROM paid_orders WHERE source_info = $1 AND created_at >= date_trunc('month', now())`, [`agency:${id}`]).catch(() => ({ rows: [{ n: 0 }] }));
  return rows[0]?.n || 0;
}

/**
 * In the last 6 days of the month, one email to each active agency that still has articles left:
 * they don't carry over. Once a month, never to an agency that used them all.
 */
export async function sendAgencyReminders(): Promise<number> {
  const now = new Date();
  const last = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate();
  if (last - now.getUTCDate() > 5 || !process.env.RESEND_API_KEY) return 0;
  const month = now.toISOString().slice(0, 7);
  await ensureAgencyTable();
  const { rows } = await pool.query<AgencySub>(
    `SELECT id, email, agency, plan, site_slug, status FROM agency_subs WHERE status = 'active' AND coalesce(reminded_month, '') <> $1 LIMIT 50`, [month]);
  const { sites } = await import("@/config/sites");
  const { sendCustomer } = await import("@/lib/customer-email");
  const { Resend } = await import("resend");
  const resend = new Resend(process.env.RESEND_API_KEY);
  const e = (x: string) => x.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);
  let n = 0;
  for (const ag of rows) {
    await pool.query(`UPDATE agency_subs SET reminded_month = $2 WHERE id = $1`, [ag.id, month]);
    const plan = agencyPlan(ag.plan);
    if (!plan) continue;
    const left = plan.quota - (await agencyUsed(ag.id));
    if (left <= 0) continue;
    const site = sites[ag.site_slug || ""] || Object.values(sites)[0];
    const days = last - now.getUTCDate() + 1;
    await sendCustomer(resend, site.name, {
      to: ag.email,
      subject: `${site.name}: ${left} article${left === 1 ? "" : "s"} left in your ${plan.name} plan this month`,
      html: `<p>Hello ${e(ag.agency)},</p><p>You still have <b>${left} of ${plan.quota}</b> articles in your ${e(plan.name)} plan this month, and ${days} day${days === 1 ? "" : "s"} to use them. Unused articles don't carry over to next month.</p><p style="margin:22px 0"><a href="${agencyLink(site.domain, ag.id)}" style="display:inline-block;background:#111;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Publish an article</a></p><p>${e(site.name)}</p>`,
    }).catch(() => null);
    n++;
  }
  return n;
}
