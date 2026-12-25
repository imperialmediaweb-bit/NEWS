import crypto from "crypto";
import pool from "@/lib/db";
import { sites } from "@/config/sites";
import { newOwnerToken } from "@/lib/directory-owner";
import { catBySlug } from "@/lib/directory-categories";
import { pressPageFor } from "@/config/press-industries";
import { Resend } from "resend";
import { isBotSubmitter } from "@/lib/bot-submitter";
import { PRODUCTS } from "@/lib/paid";
import { plaqueTier, TIER_LABEL } from "@/lib/plaque";

/**
 * One follow-up email, 3 days after an owner listed or claimed their business
 * for free: a calm list of what they can do (all of it also in their
 * dashboard). Earlier versions sent day 3 (a monthly article about you), day 10
 * (Premium: first in your city), day 14 (last reminder). They stop as soon as
 * the business has a paid website, and never go to anyone who unsubscribed.
 * Marketing email under CAN-SPAM: needs NEWSLETTER_POSTAL_ADDRESS (a real
 * postal address in the footer); without it nothing is sent.
 */
const STEPS = [3, 10] as const;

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
       AND NOT EXISTS (SELECT 1 FROM paid_orders po WHERE po.business_id = b.id AND po.status NOT IN ('awaiting_payment','cancelled','refunded'))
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
  const press = `https://${site.domain}${pressPageFor(b.category)}`;
  const item = (icon: string, title: string, text: string) => `<tr><td style="padding:8px 10px 8px 0;font-size:20px;vertical-align:top">${icon}</td><td style="padding:8px 0;font-size:15px"><b>${title}</b><br><span style="color:#444">${text}</span></td></tr>`;
  const usd = (c: number) => `$${(c / 100).toFixed(0)}`;
  if (step === 3) {
    // day 3: free things only (a coupon, a complete page)
    const { rows: [c] } = await pool.query<{ pct: number }>(
      `SELECT (100 * ((length(coalesce(description,'')) >= 120)::int + (photo_url IS NOT NULL)::int + (logo_url IS NOT NULL)::int + (hours IS NOT NULL)::int
               + (website IS NOT NULL AND phone IS NOT NULL)::int) / 5)::int AS pct FROM businesses WHERE id = $1`, [b.id]).catch(() => ({ rows: [{ pct: 0 }] }));
    const pct = c?.pct ?? 0;
    subject = `A free coupon for ${b.name} on ${site.name}`;
    body = `<p>Hello,</p><p>${e(b.name)} is listed in the ${e(site.state)} Business Guide on ${e(site.name)}. Two free things that bring customers in:</p>
<table role="presentation" cellpadding="0" cellspacing="0">
${item("🎟️", "Put up a coupon, free", `A discount or a small gift for first-time customers. It shows on your page and in the guide's Coupons &amp; deals, with a ready-made code. Takes a minute.`)}
${item("✏️", `Your page is ${pct}% complete`, pct >= 100 ? "Nicely done: everything is filled in." : "Add photos, your logo, opening hours and a few lines about you. Complete pages get more calls.")}
</table>${btn("Add my free coupon")}<p style="color:#444;font-size:14px">Questions? Just reply to this email.</p>`;
  } else {
    // day 10: one paid offer
    const tier = await plaqueTier(b.site_slug, { id: b.id, city_slug: b.city_slug, category: b.category }).catch(() => null);
    const sp = usd(PRODUCTS.spotlight.cents), pk = usd(PRODUCTS.spotlight_bundle.cents);
    subject = `Put ${b.name} first in ${b.city}`;
    body = `<p>Hello,</p><p>When people in ${e(b.city)} look for ${e(cat.toLowerCase())} on ${e(site.name)}, the businesses with <b>Business Spotlight</b> come first.</p>
<table role="presentation" cellpadding="0" cellspacing="0">
${item("⭐", `Business Spotlight: ${sp}, once`, `${e(b.name)} at the top of ${e(cat.toLowerCase())} in ${e(b.city)} for 12 months, a profile article about you in the paper, a ★ Featured badge and 7 days of banners in the guide. No renewal.`)}
${item("🏆", `Complete package: ${pk}`, `Spotlight, 7 days on the ${e(site.name)} homepage, the Readers' Choice award plaque and a coupon with your own code.${tier ? ` ${e(b.name)} is a Readers' Choice ${e(TIER_LABEL[tier])} this year.` : ""}`)}
</table>${btn("See my options")}<p style="color:#444;font-size:14px">This is the last reminder we send. Questions? Just reply to this email.</p>`;
  }
  const footer = `<p style="margin-top:28px;font-size:12px;color:#666">${site.name} · ${e(postal)}<br>You get this because you listed ${e(b.name)} in the ${site.name} business directory. <a href="${unsub}">Unsubscribe</a></p>`;
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: `${site.name} <contact@alabama-express.com>`, to: b.owner_email, replyTo: process.env.SUBMISSIONS_EMAIL || "ainewss2023@gmail.com",
    subject: subject.slice(0, 180), html: body + `<p>${site.name}</p>` + footer,
    headers: { "List-Unsubscribe": `<${unsub}>` },
  });
  return !error;
}
