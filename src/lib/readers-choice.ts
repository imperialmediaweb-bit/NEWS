import crypto from "crypto";
import pool from "@/lib/db";
import { dirSchema } from "@/lib/directory";

/**
 * Readers' Choice: readers vote for their favourite local business, per town and field.
 * One confirmed vote per email per town and field; votes cannot be bought. After voting
 * closes, the business with the most confirmed votes wins (at least MIN_VOTES), the next
 * two are finalists. Winners get the title free; the Winner Package (article, badge,
 * certificate) is the paid extra.
 */
export const RC_YEAR = 2027;
export const RC_OPENS = new Date("2026-12-15T05:00:00Z");
export const RC_CLOSES = new Date("2027-02-01T04:59:59Z"); // end of Jan 31, Eastern
export const RC_RESULTS = new Date("2027-02-15T14:00:00Z");
export const RC_MIN_VOTES = Number(process.env.RC_MIN_VOTES || 10);
export const RC_MIN_LISTED = 3; // a town and field needs at least this many businesses to have a contest

export type RcPhase = "soon" | "open" | "counting" | "results";
export function rcPhase(now = new Date()): RcPhase {
  if (process.env.RC_PHASE) return process.env.RC_PHASE as RcPhase;
  if (now < RC_OPENS) return "soon";
  if (now <= RC_CLOSES) return "open";
  if (now < RC_RESULTS) return "counting";
  return "results";
}
export const rcDate = (d: Date) => d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" });

let ready: Promise<unknown> | null = null;
export function rcSchema() {
  ready ??= (async () => {
    await dirSchema();
    await pool.query(`CREATE TABLE IF NOT EXISTS rc_votes (
      id SERIAL PRIMARY KEY, year INT NOT NULL, site_slug VARCHAR(100) NOT NULL, city_slug TEXT NOT NULL, category VARCHAR(60) NOT NULL,
      business_id INT NOT NULL, email TEXT NOT NULL, token TEXT NOT NULL, verified BOOLEAN NOT NULL DEFAULT FALSE, ip_hash TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(), verified_at TIMESTAMPTZ,
      UNIQUE (year, site_slug, city_slug, category, email))`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_rc_votes_race ON rc_votes (year, site_slug, city_slug, category) WHERE verified`);
    await pool.query(`ALTER TABLE businesses ADD COLUMN IF NOT EXISTS marketing_optout BOOLEAN NOT NULL DEFAULT FALSE`);
    await pool.query(`CREATE TABLE IF NOT EXISTS rc_notified (year INT NOT NULL, business_id INT NOT NULL, sent_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (year, business_id))`);
  })().catch((e) => { ready = null; throw e; });
  return ready;
}

export type Nominee = { id: number; name: string; slug: string; city: string; address: string | null; photo_url: string | null; claimed: boolean; votes: number };

/** The businesses in one town and field, with their confirmed votes (most first, then name). */
export async function nominees(site: string, city: string, category: string): Promise<Nominee[]> {
  await rcSchema();
  const { rows } = await pool.query<Nominee>(
    `SELECT b.id, b.name, b.slug, b.city, b.address, b.photo_url, b.claimed,
            COALESCE((SELECT COUNT(*) FROM rc_votes v WHERE v.year = $4 AND v.verified AND v.business_id = b.id AND v.city_slug = $2 AND v.category = $3), 0)::int AS votes
       FROM businesses b
      WHERE b.site_slug = $1 AND b.city_slug = $2 AND b.category = $3 AND b.status = 'active' AND b.parent_id IS NULL
      ORDER BY votes DESC, b.claimed DESC, b.rating_count DESC, b.name
      LIMIT 300`, [site, city, category, RC_YEAR]);
  return rows;
}

/** Whether a town and field has enough businesses for a contest. */
export async function hasRace(site: string, city: string, category: string) {
  const { rows } = await pool.query<{ n: number }>(
    `SELECT COUNT(*)::int n FROM (SELECT 1 FROM businesses WHERE site_slug = $1 AND city_slug = $2 AND category = $3 AND status = 'active' AND parent_id IS NULL LIMIT ${RC_MIN_LISTED}) x`,
    [site, city, category]).catch(() => ({ rows: [{ n: RC_MIN_LISTED }] }));
  return rows[0].n >= RC_MIN_LISTED;
}

/** Winner and finalists, only once results are out and the leader has enough votes. */
export function results(list: Nominee[]) {
  const ranked = list.filter((n) => n.votes > 0);
  const winner = ranked[0] && ranked[0].votes >= RC_MIN_VOTES && (!ranked[1] || ranked[0].votes > ranked[1].votes) ? ranked[0] : null;
  return { winner, finalists: winner ? ranked.slice(1, 3).filter((n) => n.votes >= Math.ceil(RC_MIN_VOTES / 2)) : [] };
}

/** Towns and fields with a contest: enough businesses listed. */
export async function races(site: string, city?: string) {
  await rcSchema();
  const { rows } = await pool.query<{ city_slug: string; city: string; category: string; n: number; votes: number }>(
    `SELECT b.city_slug, MIN(b.city) city, b.category, COUNT(*)::int n,
            COALESCE((SELECT COUNT(*) FROM rc_votes v WHERE v.year = $2 AND v.verified AND v.site_slug = $1 AND v.city_slug = b.city_slug AND v.category = b.category), 0)::int votes
       FROM businesses b WHERE b.site_slug = $1 AND b.status = 'active' AND b.parent_id IS NULL ${city ? "AND b.city_slug = $3" : ""}
      GROUP BY b.city_slug, b.category HAVING COUNT(*) >= ${RC_MIN_LISTED}
      ORDER BY votes DESC, n DESC`, city ? [site, RC_YEAR, city] : [site, RC_YEAR]);
  return rows;
}

export const rcPath = (city: string, category?: string) => `/readers-choice/${city}${category ? `/${category}` : ""}`;

/** The link an owner shares: their town and field's ballot, their business picked. */
export const voteLink = (domain: string, b: { city_slug: string; category: string; slug: string }) =>
  `https://${domain}${rcPath(b.city_slug, b.category)}?vote=${encodeURIComponent(b.slug)}`;

export const ipHashOf = (ip: string) => crypto.createHash("sha256").update(`rc:${ip}`).digest("hex").slice(0, 32);

/**
 * One email per listed owner, once per contest: "you're nominated, here is your vote link".
 * Claimed listings with an owner email, never to anyone who unsubscribed; at most PER_RUN a run.
 * Needs NEWSLETTER_POSTAL_ADDRESS (a postal address is required in marketing email), like the owner drip.
 */
export async function sendNomineeEmails(limit = Number(process.env.RC_EMAILS_PER_RUN || 40)): Promise<number> {
  const postal = process.env.NEWSLETTER_POSTAL_ADDRESS;
  if (rcPhase() !== "open" || !postal || !process.env.RESEND_API_KEY || process.env.RC_EMAILS === "0") return 0;
  await rcSchema();
  const { rows } = await pool.query<{ id: number; name: string; city: string; city_slug: string; category: string; slug: string; site_slug: string; owner_email: string }>(
    `SELECT b.id, b.name, b.city, b.city_slug, b.category, b.slug, b.site_slug, b.owner_email FROM businesses b
      WHERE b.claimed AND b.owner_email IS NOT NULL AND b.status = 'active' AND NOT COALESCE(b.marketing_optout, FALSE)
        AND NOT EXISTS (SELECT 1 FROM rc_notified n WHERE n.year = $1 AND n.business_id = b.id)
        -- not in the first 6 days after approval, so it never lands with the welcome email
        AND NOT EXISTS (SELECT 1 FROM business_claims c WHERE c.business_id = b.id AND c.status = 'applied' AND COALESCE(c.reviewed_at, c.created_at) > now() - interval '6 days')
        AND (SELECT COUNT(*) FROM businesses o WHERE o.site_slug = b.site_slug AND o.city_slug = b.city_slug AND o.category = b.category AND o.status = 'active') >= $2
      ORDER BY b.id LIMIT $3`, [RC_YEAR, RC_MIN_LISTED, limit]).catch(() => ({ rows: [] }));
  if (!rows.length) return 0;
  const { sites } = await import("@/config/sites");
  const { catBySlug } = await import("@/lib/directory-categories");
  const { optoutSig } = await import("@/lib/owner-drip");
  const { customerEmail, sendCustomer } = await import("@/lib/customer-email");
  const { Resend } = await import("resend");
  const resend = new Resend(process.env.RESEND_API_KEY);
  const e = (x: string) => x.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);
  let n = 0;
  for (const b of rows) {
    await pool.query(`INSERT INTO rc_notified (year, business_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [RC_YEAR, b.id]);
    const site = sites[b.site_slug];
    if (!site) continue;
    const cat = catBySlug(b.category)?.name.toLowerCase() || "businesses";
    const link = voteLink(site.domain, b);
    const msg = `We're nominated for ${site.name} Readers' Choice ${RC_YEAR}! If you like working with us, please vote for ${b.name}: ${link}`;
    const unsub = `https://${site.domain}/api/directory/unsubscribe?b=${b.id}&s=${optoutSig(b.id)}`;
    await sendCustomer(resend, site.name, {
      to: b.owner_email,
      subject: `${b.name} is nominated: ${site.name} Readers' Choice ${RC_YEAR}`.slice(0, 150),
      html: customerEmail({
        site: site.name, domain: site.domain, accent: site.accent,
        title: `You're nominated for Readers' Choice ${RC_YEAR}`,
        intro: `<p>Hello,</p><p><b>${e(b.name)}</b> is nominated for best ${e(cat)} in ${e(b.city)} in the ${e(site.name)} Readers' Choice ${RC_YEAR}. Readers vote until ${rcDate(RC_CLOSES)}; the winner is announced ${rcDate(RC_RESULTS)}.</p><p>The businesses whose customers vote win. Share your vote link with them:</p>`,
        button: { label: "See your ballot", href: link },
        body: `<p style="font-size:14px;word-break:break-all;color:#374151">${e(link)}</p>
<p style="margin:14px 0 6px"><b>A message you can copy</b> (email, text, Facebook):</p>
<p style="padding:12px;background:#f8f5ee;border-radius:8px;font-size:14px">${e(msg)}</p>
<p style="font-size:14px;color:#4b5563">One vote per person, confirmed by email. Votes cannot be bought.</p>
<p style="font-size:12px;color:#9ca3af;margin-top:22px">${e(postal)} · <a href="${unsub}" style="color:#9ca3af">Unsubscribe</a></p>`,
      }),
    }).catch(() => null);
    n++;
  }
  return n;
}
