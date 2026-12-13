import crypto from "crypto";
import pool from "@/lib/db";
import { sites } from "@/config/sites";
import { newOwnerToken } from "@/lib/directory-owner";
import { catBySlug } from "@/lib/directory-categories";
import { pressPageFor } from "@/config/press-industries";
import { Resend } from "resend";
import { isBotSubmitter } from "@/lib/bot-submitter";

/**
 * One follow-up email, 3 days after an owner listed or claimed their business
 * for free: a calm list of what they can do (all of it also in their
 * dashboard). Earlier versions sent day 3 (a monthly article about you), day 10
 * (Premium: first in your city), day 14 (last reminder). They stop as soon as
 * the business has a paid website, and never go to anyone who unsubscribed.
 * Marketing email under CAN-SPAM: needs NEWSLETTER_POSTAL_ADDRESS (a real
 * postal address in the footer); without it nothing is sent.
 */
const STEPS = [3] as const;

let ready: Promise<unknown> | null = null;
function schema() {
  ready ??= pool.query(`
    CREATE TABLE IF NOT EXISTS owner_drip (business_id INT NOT NULL, step INT NOT NULL, sent_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (business_id, step));
    ALTER TABLE businesses ADD COLUMN IF NOT EXISTS marketing_optout BOOLEAN NOT NULL DEFAULT FALSE;
  `).catch(() => { ready = null; });
  return ready;
}

/** Unsubscribe links are signed, so nobody can opt someone else out by guessing ids. */
export function optoutSig(businessId: number): string {
  return crypto.createHmac("sha256", process.env.CRON_SECRET || "x").update(`optout:${businessId}`).digest("hex").slice(0, 24);
}

type Row = { id: number; slug: string; name: string; city: string; city_slug: string; category: string; site_slug: string; owner_email: string; since: string; days: number };

export async function sendOwnerDrip(limit = 40): Promise<number> {
  const postal = process.env.NEWSLETTER_POSTAL_ADDRESS;
  if (!postal || !process.env.RESEND_API_KEY) return 0;
  await schema();
  // owners whose claim or free listing was approved, no paid website, not unsubscribed
  const { rows } = await pool.query<Row>(`
    SELECT b.id, b.slug, b.name, b.city, b.city_slug, b.category, b.site_slug, b.owner_email, MIN(c.created_at) AS since,
           EXTRACT(DAY FROM now() - MIN(c.created_at))::int AS days
      FROM businesses b JOIN business_claims c ON c.business_id = b.id AND c.status = 'applied'
     WHERE b.claimed AND b.owner_email IS NOT NULL AND NOT b.marketing_optout
       AND NOT EXISTS (SELECT 1 FROM business_sites s WHERE s.business_id = b.id AND s.status IN ('active', 'past_due'))
     GROUP BY b.id
    HAVING now() - MIN(c.created_at) BETWEEN interval '3 days' AND interval '20 days'
     LIMIT $1`, [limit]).catch(() => ({ rows: [] as Row[] }));
  let n = 0;
  for (const b of rows) {
    if (isBotSubmitter(b.owner_email)) continue;
    const step = [...STEPS].reverse().find((d) => b.days >= d);
    if (!step) continue;
    // one email per run, the latest step due, and never the same step twice
    const { rowCount } = await pool.query(`INSERT INTO owner_drip (business_id, step) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [b.id, step]);
    if (!rowCount) continue;
    // skip older steps that weren't sent (e.g. after a pause): mark them done
    await pool.query(`INSERT INTO owner_drip (business_id, step) SELECT $1, s FROM unnest($2::int[]) s ON CONFLICT DO NOTHING`, [b.id, STEPS.filter((d) => d < step)]);
    if (await sendStep(b, step, postal).catch(() => false)) n++;
  }
  return n;
}

async function sendStep(b: Row, step: number, postal: string): Promise<boolean> {
  const site = sites[b.site_slug];
  if (!site) return false;
  const e = (x: string) => x.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);
  const dash = `https://${site.domain}/directory/owner?t=${await newOwnerToken(b.owner_email, b.site_slug)}`;
  const unsub = `https://${site.domain}/api/directory/unsubscribe?b=${b.id}&s=${optoutSig(b.id)}`;
  const btn = (label: string) => `<p style="margin:22px 0"><a href="${dash}" style="display:inline-block;background:#111;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">${label}</a></p>`;
  const cat = catBySlug(b.category)?.name || "businesses";
  let subject = "", body = "";
  void step;
  const press = `https://${site.domain}${pressPageFor(b.category)}`;
  const item = (icon: string, title: string, text: string) => `<tr><td style="padding:8px 10px 8px 0;font-size:20px;vertical-align:top">${icon}</td><td style="padding:8px 0;font-size:15px"><b>${title}</b><br><span style="color:#444">${text}</span></td></tr>`;
  subject = `${b.name} on ${site.name}: what you can do next`;
  body = `<p>Hello,</p><p>${e(b.name)} is listed in the ${e(site.state)} Business Guide on ${e(site.name)}. Everything below is optional and waits for you in your dashboard, whenever it suits you:</p>
<table role="presentation" cellpadding="0" cellspacing="0">
${item("✏️", "Your page, free", "Add services, photos, hours and a description; reply to reviews.")}
${item("🌐", "Your website, already built", "A private preview is ready. Publish it if you like it: $9 the first month, then $29/month, with one article a month about you in the paper.")}
${item("📣", "News about your business", `An opening, a new service, an award: published in ${e(site.name)} for $49, with free writing help. <a href="${press}">Write it</a>.`)}
${item("🎙️", "Meet the Owner", `Your story in ${e(site.name)}, in your own words, with your photo: $79. <a href="https://${site.domain}/meet-the-owner?b=${encodeURIComponent(b.slug)}">Tell it</a>.`)}
${item("🎉", "Just opened?", `Announce your grand opening in ${e(site.name)}: date, address, opening offer. $39. <a href="https://${site.domain}/grand-opening?b=${encodeURIComponent(b.slug)}">Announce it</a>.`)}
${item("⭐", "First in your town", `Business Spotlight puts ${e(b.name)} at the top of ${e(cat.toLowerCase())} in ${e(b.city)} for 12 months: $49.`)}
${item("🇺🇸", "All of America", `Your news on all 50 state news sites: <a href="https://${site.domain}/all-50-states">$149</a>.`)}
</table>${btn("Open my dashboard")}<p style="color:#444;font-size:14px">This is the only reminder we send. Questions? Just reply to this email.</p>`;
  const footer = `<p style="margin-top:28px;font-size:12px;color:#666">${site.name} · ${e(postal)}<br>You get this because you listed ${e(b.name)} in the ${site.name} business directory. <a href="${unsub}">Unsubscribe</a></p>`;
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: `${site.name} <contact@alabama-express.com>`, to: b.owner_email, replyTo: process.env.SUBMISSIONS_EMAIL || "ainewss2023@gmail.com",
    subject: subject.slice(0, 180), html: body + `<p>${site.name}</p>` + footer,
    headers: { "List-Unsubscribe": `<${unsub}>` },
  });
  return !error;
}
