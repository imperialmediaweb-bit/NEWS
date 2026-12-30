import crypto from "crypto";
import pool from "@/lib/db";
import { dirSchema } from "@/lib/directory";

/** Owner sign-in by emailed link: a token valid 7 days for the email that claimed the listing(s). */
export async function ownerSchema() {
  await dirSchema();
  await pool.query(`CREATE TABLE IF NOT EXISTS owner_tokens (token TEXT PRIMARY KEY, email TEXT NOT NULL, site_slug VARCHAR(100) NOT NULL, expires_at TIMESTAMPTZ NOT NULL)`);
}
export async function newOwnerToken(email: string, site: string) {
  await ownerSchema();
  const token = crypto.randomBytes(24).toString("hex");
  await pool.query(`INSERT INTO owner_tokens (token, email, site_slug, expires_at) VALUES ($1, lower($2), $3, now() + interval '7 days')`, [token, email, site]);
  return token;
}
/** The businesses this token's email owns on this site (claimed ones). */
export async function ownerBusinesses(token: string, site: string) {
  await ownerSchema();
  const { rows: t } = await pool.query(`SELECT email FROM owner_tokens WHERE token = $1 AND site_slug = $2 AND expires_at > now()`, [String(token).slice(0, 64), site]);
  if (!t[0]) return null;
  const { rows } = await pool.query(`SELECT * FROM businesses WHERE site_slug = $1 AND lower(owner_email) = $2 AND status <> 'hidden' AND parent_id IS NULL ORDER BY name`, [site, t[0].email]);
  return { email: t[0].email as string, businesses: rows };
}
export async function ownerStats(businessId: number, days = 30) {
  await pool.query(`CREATE TABLE IF NOT EXISTS business_events (business_id INT NOT NULL, kind VARCHAR(20) NOT NULL, day DATE NOT NULL, n INT NOT NULL DEFAULT 0, PRIMARY KEY (business_id, kind, day))`);
  const { rows } = await pool.query(`SELECT kind, SUM(n)::int n FROM business_events WHERE business_id = $1 AND day > current_date - $2::int GROUP BY kind`, [businessId, days]);
  return Object.fromEntries(rows.map((r: { kind: string; n: number }) => [r.kind, r.n])) as Record<string, number>;
}

/** Welcome email to a business owner (after approval or payment): dashboard link and what they can do there. */
export async function sendOwnerWelcome(siteSlug: string, businessId: number) {
  if (!process.env.RESEND_API_KEY) return false;
  const { sites } = await import("@/config/sites");
  const { Resend } = await import("resend");
  const site = sites[siteSlug];
  const { rows } = await pool.query(`SELECT name, slug, city, owner_email FROM businesses WHERE id = $1`, [businessId]);
  const b = rows[0];
  if (!site || !b?.owner_email) return false;
  if ((await import("@/lib/bot-submitter")).isBotSubmitter(b.owner_email)) return false;
  const token = await newOwnerToken(b.owner_email, siteSlug);
  const dash = `https://${site.domain}/directory/owner?t=${token}`;
  // the website preview is built now, so the owner finds it ready
  let preview: string | null = null;
  try {
    const { draftSite } = await import("@/lib/business-site");
    const full = (await pool.query(`SELECT * FROM businesses WHERE id = $1`, [businessId])).rows[0];
    const ds = full ? await draftSite(full) : null;
    if (ds) preview = `https://${site.domain}/b/${ds.slug}?t=${token}`;
  } catch { /* the owner can still build it from the dashboard */ }
  const { rows: asked } = await pool.query(`SELECT data->>'more_towns' AS t, reviewed_by = 'offer' AS offer, offer_kind AS kind FROM business_claims WHERE business_id = $1 AND lower(email) = lower($2) ORDER BY id DESC LIMIT 1`, [businessId, b.owner_email]);
  const towns = String(asked[0]?.t || "").split("\n").filter(Boolean);
  const { welcomeHtml } = await import("@/lib/welcome-email");
  const { welcomeEligible } = await import("@/lib/owner-agent");
  const welcome = await welcomeEligible({ id: businessId, owner_email: b.owner_email });
  const { guideFor } = await import("@/lib/city-guides");
  const { slugOf } = await import("@/lib/topic-page");
  const { optoutSig } = await import("@/lib/owner-drip");
  const g = guideFor(siteSlug, slugOf(b.city || ""));
  const postal = process.env.NEWSLETTER_POSTAL_ADDRESS, unsub = `https://${site.domain}/api/directory/unsubscribe?b=${businessId}&s=${optoutSig(businessId)}`;
  // asked for many towns before the one-free-page rule: this email says it in place of the usual welcome
  const agency = asked[0]?.offer && asked[0].kind === "agency" ? await import("@/lib/agency-offer-email") : null;
  const more = !agency && asked[0]?.offer && towns.length ? await import("@/lib/more-towns-email") : null;
  await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: `${site.name} <contact@alabama-express.com>`, to: b.owner_email, replyTo: process.env.SUBMISSIONS_EMAIL || "ainewss2023@gmail.com",
    subject: agency ? agency.agencyOfferSubject(b.name, b.city).slice(0, 180) : more ? more.moreTownsSubject(b.name, b.city) : `${b.name} is live: add your free coupon`.slice(0, 180),
    html: agency ? agency.agencyOfferHtml({ site, name: b.name, city: b.city, slug: b.slug, dash, postal, unsub }) : more ? more.moreTownsHtml({ site, name: b.name, city: b.city, slug: b.slug, towns, dash, postal, unsub }) : welcomeHtml({
      towns, welcome, spot: (await import("@/lib/spotlight-offer")).offerPath(businessId),
      site, name: b.name, city: b.city, slug: b.slug, dash, preview,
      guide: g?.published ? { name: g.name, slug: g.slug } : null,
      postal, unsub,
    }),
  }).catch(() => null);
  return true;
}
