import crypto from "crypto";
import pool from "@/lib/db";
import { sites } from "@/config/sites";

/**
 * "Get alerts about this business": a reader follows a business by email (confirmed by a link)
 * and hears, at most once a day, about its new deals and new articles in the paper.
 * Every email has a one-click unsubscribe.
 */
let ready: Promise<unknown> | null = null;
export const alertsSchema = () => (ready ??= pool.query(`CREATE TABLE IF NOT EXISTS business_followers (
    id SERIAL PRIMARY KEY, business_id INT NOT NULL, email TEXT NOT NULL, token TEXT NOT NULL, confirmed BOOLEAN NOT NULL DEFAULT FALSE,
    last_sent TIMESTAMPTZ NOT NULL DEFAULT now(), created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE (business_id, email))`).catch(() => { ready = null; }));

export async function follow(siteSlug: string, businessId: number, bizName: string, email: string) {
  await alertsSchema();
  const token = crypto.randomBytes(20).toString("hex");
  const { rows } = await pool.query(`INSERT INTO business_followers (business_id, email, token) VALUES ($1,$2,$3) ON CONFLICT (business_id, email) DO UPDATE SET token = EXCLUDED.token WHERE NOT business_followers.confirmed RETURNING id`, [businessId, email, token]);
  if (!rows[0] || !process.env.RESEND_API_KEY) return !!rows[0];
  const site = sites[siteSlug];
  const { Resend } = await import("resend");
  const { customerEmail, sendCustomer } = await import("@/lib/customer-email");
  const link = `https://${site.domain}/api/directory/alerts?confirm=${token}`;
  const e = (x: string) => x.replace(/[<>&"]/g, "");
  await sendCustomer(new Resend(process.env.RESEND_API_KEY), site.name, {
    to: email, subject: `Confirm: alerts about ${bizName}`.slice(0, 150),
    html: customerEmail({ site: site.name, domain: site.domain, accent: site.accent, title: "Confirm your alerts", intro: `<p>You asked to hear about new deals and news from <b>${e(bizName)}</b> on ${e(site.name)}.</p>`, button: { label: "Yes, send me alerts", href: link }, body: `<p style="font-size:13px;color:#6b7280">If it wasn't you, ignore this email and nothing happens. At most one email a day; unsubscribe any time.</p>` }),
  }).catch(() => null);
  return true;
}

/** Cron: one digest per follower and business, when there is something new since the last one. */
export async function sendBizAlerts(limit = 200): Promise<number> {
  if (!process.env.RESEND_API_KEY) return 0;
  await alertsSchema();
  const { rows } = await pool.query(`
    SELECT f.id, f.email, f.token, f.last_sent, b.id AS bid, b.name, b.slug, b.site_slug,
      (SELECT json_agg(json_build_object('title', d.title, 'details', d.details, 'until', d.expires_at)) FROM business_deals d WHERE d.business_id = b.id AND d.status = 'live' AND d.created_at > f.last_sent) AS deals,
      (SELECT json_agg(json_build_object('title', o.title, 'slug', o.article_slug)) FROM paid_orders o WHERE o.business_id = b.id AND o.status = 'published' AND o.published_at > f.last_sent) AS stories
    FROM business_followers f JOIN businesses b ON b.id = f.business_id
    WHERE f.confirmed AND f.last_sent < now() - interval '20 hours' LIMIT $1`, [limit]).catch(() => ({ rows: [] as Record<string, never>[] }));
  const { Resend } = await import("resend");
  const { customerEmail, sendCustomer } = await import("@/lib/customer-email");
  const resend = new Resend(process.env.RESEND_API_KEY);
  const e = (x: string) => String(x || "").replace(/[<>&"]/g, "");
  let n = 0;
  for (const r of rows as Array<{ id: number; email: string; token: string; name: string; slug: string; site_slug: string; deals: Array<{ title: string; details: string | null; until: string }> | null; stories: Array<{ title: string; slug: string }> | null }>) {
    if (!r.deals?.length && !r.stories?.length) continue;
    const site = sites[r.site_slug];
    if (!site) continue;
    await pool.query(`UPDATE business_followers SET last_sent = now() WHERE id = $1`, [r.id]);
    const page = `https://${site.domain}/directory/listing/${r.slug}?utm_source=alert`;
    const items = [
      ...(r.deals || []).map((d) => `<li><b>Deal:</b> ${e(d.title)}${d.details ? ` · ${e(d.details)}` : ""} <span style="color:#6b7280">(until ${new Date(d.until).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })})</span></li>`),
      ...(r.stories || []).map((s) => `<li><b>In the news:</b> <a href="https://${site.domain}/${e(s.slug)}">${e(s.title)}</a></li>`),
    ].join("");
    await sendCustomer(resend, site.name, {
      to: r.email, subject: `New from ${r.name}`.slice(0, 150),
      html: customerEmail({ site: site.name, domain: site.domain, accent: site.accent, title: `New from ${e(r.name)}`, intro: `<ul style="padding-left:18px;line-height:1.6">${items}</ul>`, button: { label: `See ${e(r.name)}`, href: page }, body: `<p style="font-size:12px;color:#9ca3af"><a href="https://${site.domain}/api/directory/alerts?stop=${r.token}" style="color:#9ca3af">Stop these alerts</a></p>` }),
    }).catch(() => null);
    n++;
  }
  return n;
}
