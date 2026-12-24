import crypto from "crypto";
import pool from "@/lib/db";
import { sites } from "@/config/sites";
import { Resend } from "resend";
import { isBotSubmitter } from "@/lib/bot-submitter";
import { optoutSig } from "@/lib/owner-drip";

/**
 * "How has the guide helped you?": one email, once per owner email, to owners
 * who claimed or listed their business at least 10 days ago. Their answer is a
 * testimonial about our directory (never about their own business), stored as
 * pending; only answers given with consent and approved are shown. Nothing is
 * offered in exchange. Marketing email: needs NEWSLETTER_POSTAL_ADDRESS, honours
 * the owner's unsubscribe, at most PER_RUN a run and PER_DAY a day.
 */
const PER_RUN = 10, PER_DAY = 40;

let ready: Promise<unknown> | null = null;
export function ensureTestimonials() {
  ready ??= pool.query(`
    CREATE TABLE IF NOT EXISTS guide_testimonials (
      id SERIAL PRIMARY KEY, business_id INT NOT NULL, site_slug VARCHAR(100) NOT NULL, name TEXT NOT NULL, role TEXT,
      body TEXT NOT NULL, rating INT, status VARCHAR(20) NOT NULL DEFAULT 'pending', created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (business_id));
    CREATE TABLE IF NOT EXISTS testimonial_asks (email TEXT PRIMARY KEY, business_id INT NOT NULL, sent_at TIMESTAMPTZ NOT NULL DEFAULT now());
    ALTER TABLE businesses ADD COLUMN IF NOT EXISTS marketing_optout BOOLEAN NOT NULL DEFAULT FALSE;
  `).catch((e) => { ready = null; throw e; });
  return ready;
}

/** Signed link, so only the owner who got the email can answer for that business. */
export const testimonialSig = (businessId: number) =>
  crypto.createHmac("sha256", process.env.CRON_SECRET || "x").update(`testimonial:${businessId}`).digest("hex").slice(0, 24);

type Row = { id: number; name: string; site_slug: string; owner_email: string };

export async function sendTestimonialAsks(): Promise<number> {
  const postal = process.env.NEWSLETTER_POSTAL_ADDRESS;
  if (!postal || !process.env.RESEND_API_KEY) return 0;
  await ensureTestimonials();
  const { rows: today } = await pool.query<{ n: number }>(`SELECT COUNT(*)::int n FROM testimonial_asks WHERE sent_at > now() - interval '24 hours'`);
  const room = Math.min(PER_RUN, PER_DAY - (today[0]?.n || 0));
  if (room <= 0) return 0;
  const { rows } = await pool.query<Row>(`
    SELECT DISTINCT ON (lower(b.owner_email)) b.id, b.name, b.site_slug, b.owner_email
      FROM businesses b JOIN business_claims c ON c.business_id = b.id AND c.status = 'applied'
     WHERE b.claimed AND b.status = 'active' AND b.owner_email IS NOT NULL AND NOT b.marketing_optout
       AND c.created_at < now() - interval '10 days'
       AND NOT EXISTS (SELECT 1 FROM testimonial_asks a WHERE a.email = lower(b.owner_email))
       AND NOT EXISTS (SELECT 1 FROM guide_testimonials t WHERE t.business_id = b.id)
     ORDER BY lower(b.owner_email), c.created_at
     LIMIT $1`, [room]).catch(() => ({ rows: [] as Row[] }));
  let n = 0;
  for (const b of rows) {
    const site = sites[b.site_slug];
    if (!site || isBotSubmitter(b.owner_email)) continue;
    const { rowCount } = await pool.query(`INSERT INTO testimonial_asks (email, business_id) VALUES (lower($1), $2) ON CONFLICT DO NOTHING`, [b.owner_email, b.id]);
    if (!rowCount) continue;
    const e = (x: string) => x.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);
    const link = `https://${site.domain}/directory/testimonial?b=${b.id}&s=${testimonialSig(b.id)}`;
    const unsub = `https://${site.domain}/api/directory/unsubscribe?b=${b.id}&s=${optoutSig(b.id)}`;
    const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#1f2937;max-width:560px">
<p>Hello,</p>
<p>${e(b.name)} has been listed in the ${e(site.state)} Business Guide on ${e(site.name)} for a little while now. We are a small team and we would really like to know: <b>has the guide been useful to you?</b></p>
<p>If you have a minute, two or three sentences in your own words help other ${e(site.state)} business owners decide whether to list. Honest is best, good or bad.</p>
<p style="margin:24px 0"><a href="${link}" style="display:inline-block;background:#111;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold">Share your experience ›</a></p>
<p>Nothing is published without your permission, and there is nothing to buy. If you'd rather not, just ignore this email; we won't ask again.</p>
<p>Thank you,<br>The ${e(site.name)} team</p>
<p style="margin-top:28px;font-size:12px;color:#666">${e(site.name)} · ${e(postal)}<br>You get this because you listed ${e(b.name)} in the ${e(site.name)} business directory. <a href="${unsub}" style="color:#666">Unsubscribe</a></p></div>`;
    const { error } = (await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: `${site.name} <contact@alabama-express.com>`, to: b.owner_email, replyTo: process.env.SUBMISSIONS_EMAIL || "ainewss2023@gmail.com",
      subject: `Has the ${site.name} Business Guide helped ${b.name}?`, html, headers: { "List-Unsubscribe": `<${unsub}>` },
    }).catch((err) => ({ error: err }))) as { error?: unknown };
    if (!error) n++;
  }
  return n;
}

export type Testimonial = { id: number; name: string; role: string | null; body: string; rating: number | null; business: string; city: string; site_slug: string };

/** Approved testimonials, newest first; on one paper first, then the rest of the network. */
export async function approvedTestimonials(siteSlug: string, limit = 6): Promise<Testimonial[]> {
  await ensureTestimonials().catch(() => null);
  const { rows } = await pool.query<Testimonial>(`
    SELECT t.id, t.name, t.role, t.body, t.rating, b.name AS business, b.city, t.site_slug
      FROM guide_testimonials t JOIN businesses b ON b.id = t.business_id
     WHERE t.status = 'approved' ORDER BY (t.site_slug = $1) DESC, t.created_at DESC LIMIT $2`, [siteSlug, limit]).catch(() => ({ rows: [] as Testimonial[] }));
  return rows;
}
