import crypto from "crypto";
import pool from "@/lib/db";

/**
 * Monthly plans for PR agencies, paid by card through Stripe (subscription, cancel any time).
 * After payment the agency gets a private link to its submit page: it picks the paper from the
 * 50, sends the release, and it goes live by itself like any paid release (counted per month).
 */
export type AgencyPlan = { id: string; name: string; cents: number; quota: number; short: string; points: string[]; popular?: boolean; pack?: boolean;
  /** each article of the plan goes on all 49 papers (the media-chief.com plans); quota counts articles */
  network?: boolean;
  /** a pack of sponsored articles: published and labelled "Sponsored", not as press releases */
  sponsored?: boolean;
  /** no longer sold: kept so agencies already on it keep working */
  hidden?: boolean };

export const AGENCY_PLANS: AgencyPlan[] = [
  // same plans and prices as media-chief.com/packages: N articles a month, each on all 49 papers
  ...([["bronze", "Bronze", 12900, 1], ["silver", "Silver", 23900, 2], ["gold", "Gold", 44900, 4], ["platinum", "Platinum", 79900, 8]] as const).map(([id, name, cents, n]) => ({
    id, name, cents, quota: n, network: true, popular: id === "gold",
    short: `${n} article${n > 1 ? "s" : ""} × 49 newspapers per month`,
    points: [`${n} article${n > 1 ? "s" : ""} a month, each published on all 49 state newspapers (${n * 49} placements)`, "Each version rewritten for its state, so no duplicate content", "Links delivered within 24 hours, complete PDF report", "Casino, betting and 18+ articles count as 2 (licensed operators only)"],
  })),
  {
    id: "agency5", hidden: true, name: "Agency 5", cents: 9900, quota: 5, short: "5 releases a month on any of the 49 papers",
    points: ["5 articles a month (press releases or sponsored stories)", "Each article is published on one newspaper you pick, in any of the 49 states", "You pay about $20 per article instead of $49"],
  },
  {
    id: "agency10", hidden: true, name: "Agency 10", cents: 16900, quota: 10, short: "10 releases a month on any of the 49 papers",
    points: ["10 articles a month (press releases or sponsored stories)", "Each article is published on one newspaper you pick, in any of the 49 states", "You pay about $17 per article instead of $49"],
  },
  {
    id: "agency15", hidden: true, name: "Agency 15", cents: 22900, quota: 15, short: "15 releases a month on any of the 49 papers",
    points: ["15 articles a month (press releases or sponsored stories)", "Each article is published on one newspaper you pick, in any of the 49 states", "You pay about $15 per article instead of $49"],
  },
];

/**
 * Press release packs for companies (a law firm, a clinic): paid once, used within 12 months,
 * through the same panel as the agencies. Not a subscription, no monthly count.
 */
export const RELEASE_PACKS: AgencyPlan[] = [
  { id: "pack3", name: "3 press releases", cents: 11900, quota: 3, pack: true, short: "3 press releases, used within 12 months", points: ["3 press releases on any of the 49 state papers", "Use them whenever you like within 12 months", "About $40 each instead of $49"] },
  { id: "pack5", name: "5 press releases", cents: 17900, quota: 5, pack: true, popular: true, short: "5 press releases, used within 12 months", points: ["5 press releases on any of the 49 state papers", "Use them whenever you like within 12 months", "About $36 each instead of $49"] },
  { id: "pack10", name: "10 press releases", cents: 29900, quota: 10, pack: true, short: "10 press releases, used within 12 months", points: ["10 press releases on any of the 49 state papers", "Use them whenever you like within 12 months", "About $30 each instead of $49"] },
];

/** the same packs, for sponsored articles */
export const ARTICLE_PACKS: AgencyPlan[] = RELEASE_PACKS.map((p) => ({
  ...p, id: p.id.replace("pack", "apack"), sponsored: true, popular: false, name: `${p.quota} sponsored articles`, short: `${p.quota} sponsored articles, used within 12 months`,
  points: [`${p.quota} sponsored articles on any of the 49 state papers`, ...p.points.slice(1)],
}));

/** plans on sale (the agency page); agencyPlan() still finds the old ones */
export const AGENCY_PLANS_ON_SALE = (): AgencyPlan[] => AGENCY_PLANS.filter((p) => !p.hidden);

export const agencyPlan = (id: string) => AGENCY_PLANS.find((p) => p.id === id) || [...RELEASE_PACKS, ...ARTICLE_PACKS].find((p) => p.id === id);

let ready: Promise<unknown> | null = null;
export function ensureAgencyTable() {
  ready ??= pool.query(`CREATE TABLE IF NOT EXISTS agency_subs (
      id SERIAL PRIMARY KEY, email TEXT NOT NULL, agency TEXT NOT NULL, plan VARCHAR(20) NOT NULL,
      site_slug VARCHAR(100), stripe_subscription TEXT UNIQUE, status VARCHAR(20) NOT NULL DEFAULT 'active',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now())`)
    .then(() => pool.query(`ALTER TABLE agency_subs ADD COLUMN IF NOT EXISTS reminded_month TEXT;
      ALTER TABLE agency_subs ADD COLUMN IF NOT EXISTS logo_url TEXT;
      ALTER TABLE agency_subs ADD COLUMN IF NOT EXISTS display_name TEXT;
      ALTER TABLE agency_subs ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;
      ALTER TABLE agency_subs ADD COLUMN IF NOT EXISTS term VARCHAR(5);
      ALTER TABLE paid_orders ADD COLUMN IF NOT EXISTS units INT;
      ALTER TABLE paid_orders ADD COLUMN IF NOT EXISTS upgraded_order_id INT`))
    .catch((e) => { ready = null; throw e; });
  return ready;
}

/** Private key of an agency's submit link (no login: the link from the welcome email is the key). */
export const agencyToken = (id: number) =>
  crypto.createHmac("sha256", process.env.CRON_SECRET || "agency").update(`agency:${id}`).digest("hex").slice(0, 32);

export const agencyLink = (domain: string, id: number) => `https://${domain}/agency-plans/submit?a=${id}&t=${agencyToken(id)}`;

export type AgencySub = { id: number; email: string; agency: string; plan: string; site_slug: string | null; status: string; logo_url: string | null; display_name: string | null; expires_at: string | null; term?: string | null };

/** The agency behind a submit link, if the key is right; with how many releases it has sent this month. */
export async function agencyFromLink(a: string | null | undefined, t: string | null | undefined): Promise<(AgencySub & { used: number }) | null> {
  const id = Number(a);
  if (!id || !t || t.length !== 32) return null;
  const want = agencyToken(id);
  if (!crypto.timingSafeEqual(Buffer.from(want), Buffer.from(t))) return null;
  await ensureAgencyTable();
  const { rows } = await pool.query<AgencySub>(`SELECT id, email, agency, plan, site_slug, CASE WHEN expires_at IS NOT NULL AND expires_at < now() THEN 'expired' ELSE status END AS status, logo_url, display_name, expires_at, term FROM agency_subs WHERE id = $1`, [id]);
  if (!rows[0]) return null;
  const used = await agencyUsed(id, !!agencyPlan(rows[0].plan)?.pack);
  return { ...rows[0], used };
}

/** Articles used this calendar month (UTC); casino, betting and 18+ articles count as 2. All-50 orders are paid apart. */
export async function agencyUsed(id: number, pack = false): Promise<number> {
  const { rows } = await pool.query<{ n: number }>(
    `SELECT COALESCE(SUM(COALESCE(units, 1)), 0)::int n FROM paid_orders WHERE source_info IN ($1, $1 || ':all50') AND status <> 'awaiting_payment' AND ($2 OR created_at >= date_trunc('month', now()))`, [`agency:${id}`, pack]).catch(() => ({ rows: [{ n: 0 }] }));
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
    `SELECT id, email, agency, plan, site_slug, status, logo_url, display_name, expires_at FROM agency_subs WHERE status = 'active' AND expires_at IS NULL AND coalesce(reminded_month, '') <> $1 LIMIT 50`, [month]);
  const { sites } = await import("@/config/sites");
  const { sendCustomer } = await import("@/lib/customer-email");
  const { Resend } = await import("resend");
  const resend = new Resend(process.env.RESEND_API_KEY);
  const e = (x: string) => x.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);
  let n = 0;
  for (const ag of rows) {
    await pool.query(`UPDATE agency_subs SET reminded_month = $2 WHERE id = $1`, [ag.id, month]);
    const plan = agencyPlan(ag.plan);
    if (!plan || plan.pack) continue;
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

/** Line added to every casino, betting or 18+ article, as US rules expect. */
export const GAMBLING_LINE = "21+. Gambling problem? Call 1-800-GAMBLER.";

/**
 * An agency's article on all 50 papers: the paper it was sent from publishes it through the usual
 * paid pipeline; every other paper gets its own rewritten version through a network order.
 */
export async function agencyNetworkOrder(paidOrderId: number): Promise<number | null> {
  await ensureAgencyTable();
  const { rows } = await pool.query(`SELECT * FROM paid_orders WHERE id = $1 AND upgraded_order_id IS NULL`, [paidOrderId]);
  const o = rows[0];
  if (!o) return null;
  const { sites } = await import("@/config/sites");
  const { ensureOrdersSchema } = await import("@/lib/orders-schema");
  await ensureOrdersSchema();
  const others = Object.values(sites).filter((x) => x.slug !== o.site_slug);
  const { rows: ord } = await pool.query(
    `INSERT INTO orders (client, email, client_url, package, price, currency, paid, title, material, notes, status, token, pace_per_run, pace_every_minutes, next_publish_at)
     VALUES ($1,$2,$3,$4,$5,'USD',TRUE,$6,$7,$8,'publishing',$9,10,30,now()) RETURNING id`,
    [String(o.business || o.name).slice(0, 200), o.email, o.website || `https://${sites[o.site_slug]?.domain}`, "All 49 states (agency)", o.cents / 100, o.title, o.body,
     `Agency all-50 order, paid order #${o.id} (${o.source_info}); ${o.site_slug} publishes it itself`, crypto.randomBytes(16).toString("hex")]);
  const orderId = ord[0].id as number;
  await pool.query(`INSERT INTO order_placements (order_id, site_slug, url) VALUES ($1, $2, NULL) ON CONFLICT DO NOTHING`, [orderId, o.site_slug]);
  await pool.query(`UPDATE paid_orders SET upgraded_order_id = $2 WHERE id = $1`, [o.id, orderId]);
  return others.length ? orderId : null;
}

export type AgencyArticle = {
  id: number; title: string; client: string; paper: string; status: string; cents: number; units: number;
  all50: boolean; created_at: string; published_at: string | null; url: string | null; body: string; photo_url: string | null;
  placements: Array<{ paper: string; url: string | null; placed_at: string | null }>;
};

/** Everything an agency sent, newest first, with the live address on each paper. */
export async function agencyArticles(id: number, month?: string): Promise<AgencyArticle[]> {
  const { sites } = await import("@/config/sites");
  const { rows } = await pool.query(
    `SELECT id, title, business, site_slug, status, cents, COALESCE(units, 1) units, source_info, created_at, published_at, article_slug, body, photo_url, upgraded_order_id
       FROM paid_orders WHERE (source_info = $1 OR source_info = $2) AND status <> 'awaiting_payment'
        AND ($3::text IS NULL OR to_char(created_at, 'YYYY-MM') = $3)
      ORDER BY created_at DESC LIMIT 300`, [`agency:${id}`, `agency:${id}:all50`, month || null]).catch(() => ({ rows: [] as Record<string, unknown>[] }));
  const out: AgencyArticle[] = [];
  for (const r of rows as Array<Record<string, any>>) { // eslint-disable-line @typescript-eslint/no-explicit-any
    const site = sites[r.site_slug];
    const url = r.article_slug && site ? `https://${site.domain}/${r.article_slug}` : null;
    const placements: AgencyArticle["placements"] = [{ paper: site?.name || r.site_slug, url, placed_at: r.published_at }];
    if (r.upgraded_order_id) {
      const { rows: pl } = await pool.query(`SELECT site_slug, url, placed_at FROM order_placements WHERE order_id = $1 AND site_slug <> $2 ORDER BY site_slug`, [r.upgraded_order_id, r.site_slug]).catch(() => ({ rows: [] as Record<string, any>[] })); // eslint-disable-line @typescript-eslint/no-explicit-any
      for (const p of pl) placements.push({ paper: sites[p.site_slug]?.name || p.site_slug, url: p.url, placed_at: p.placed_at });
    }
    out.push({
      id: r.id, title: r.title, client: r.business || "", paper: site?.name || r.site_slug, status: r.status, cents: r.cents, units: r.units,
      all50: String(r.source_info).endsWith(":all50"), created_at: r.created_at, published_at: r.published_at, url, body: r.body, photo_url: r.photo_url, placements,
    });
  }
  return out;
}
