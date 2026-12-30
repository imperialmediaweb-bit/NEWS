import pool from "@/lib/db";
import { applyClaim, dirSchema } from "@/lib/directory";
import { firstPageOf } from "@/lib/one-free-page";
import { rejectSender } from "@/lib/reject-sender";

/**
 * Automatic review of free listings and claims, so the admin only sees the
 * doubtful ones:
 *  - the same business sent twice (same paper, name and phone, within 2 hours)
 *    keeps the first request; the repeats are rejected;
 *  - a NEW free listing is approved when its own website answers and shows the
 *    listing's phone number or name (the owner controls that website);
 *  - a CLAIM of a listing we already have is approved when the phone or the
 *    website domain matches what the listing already says.
 * A listing its owner already has and changed after the request is left to a person.
 * Anything else waits up to 24 hours for a person; then a single listing with a
 * phone number goes live by itself. Bulk senders always wait for a person.
 */
const digits = (v: unknown) => String(v || "").replace(/\D/g, "").slice(-10);
const hostOf = (u: unknown) => { try { return new URL(String(u)).hostname.replace(/^www\./, "").toLowerCase(); } catch { return ""; } };

export async function websiteConfirms(website: string, phone: string, name: string): Promise<boolean> {
  if (!website) return false;
  try {
    const r = await fetch(website, { headers: { "User-Agent": "Mozilla/5.0 (compatible; ExpressDirectory/1.0)" }, signal: AbortSignal.timeout(10000), redirect: "follow" });
    if (!r.ok) return false;
    const html = (await r.text()).slice(0, 600_000);
    const page = html.replace(/\D/g, "");
    if (phone.length >= 10 && page.includes(phone.slice(-7))) return true;
    // the business name (its distinctive words) on its own site
    const words = name.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3 && !["llc", "inc", "corp", "company", "services", "the"].includes(w));
    const text = html.toLowerCase();
    return words.length > 0 && words.every((w) => text.includes(w));
  } catch { return false; }
}

/**
 * Older requests piled up while the queue was blocked (12-25 December 2026). They go out slowly, because every
 * approval sends the owner a welcome email: at most BACKLOG_DAY in 24 hours and BACKLOG_RUN each half hour.
 */
const REVIEW_FROM = "2026-12-26T00:00:00Z", BACKLOG_DAY = 60, BACKLOG_RUN = 2;

/** Requests to check now, the least recently checked first, so those waiting for a person can't block the others. */
const nextClaims = (old: boolean, limit: number) => pool.query(`
    SELECT c.id, c.site_slug, c.data, c.created_at, c.name, c.ip_hash, c.vetted, b.status AS biz_status, b.phone AS cur_phone, b.website AS cur_website, b.id AS business_id
      FROM business_claims c JOIN businesses b ON b.id = c.business_id
     WHERE c.status = 'pending' AND c.order_id IS NULL AND c.created_at ${old ? "<" : ">="} $1
       AND c.offer_of IS NULL AND c.data->>'edit' IS NULL ${old ? "AND c.vetted" : ""}
       AND NOT (b.claimed AND b.status = 'active' AND b.updated_at > c.created_at)
     ORDER BY c.auto_checked_at NULLS FIRST, c.id LIMIT ${limit}`, [REVIEW_FROM]).then((r) => r.rows).catch(() => []);

export async function autoReviewClaims(): Promise<{ approved: number; duplicates: number }> {
  await dirSchema();
  const { rows: used } = await pool.query(`SELECT COUNT(*)::int AS n FROM business_claims WHERE (created_at < $1 OR vetted) AND reviewed_by IN ('auto', 'offer') AND reviewed_at > now() - interval '24 hours'`, [REVIEW_FROM]);
  const quota = Math.min(BACKLOG_RUN, BACKLOG_DAY - used[0].n);
  const fresh = await nextClaims(false, 30), old = quota > 0 ? await nextClaims(true, 12) : [];
  let oldDone = 0;
  let approved = 0, duplicates = 0;
  for (const c of [...fresh, ...old]) {
    const isOld = old.includes(c), slow = isOld || c.vetted; // hand-cleared requests share the slow daily limit
    if (slow && oldDone >= quota) continue;
    await pool.query(`UPDATE business_claims SET auto_checked_at = now() WHERE id = $1`, [c.id]);
    const d = c.data as Record<string, string>;
    const phone = digits(d.phone);
    // a repeat of an earlier request for the same business
    const { rows: dup } = await pool.query(`
      SELECT 1 FROM business_claims e WHERE e.id < $1 AND e.site_slug = $2 AND e.status IN ('pending', 'applied')
         AND lower(e.data->>'name') = lower($3) AND regexp_replace(coalesce(e.data->>'phone', ''), '\\D', '', 'g') LIKE '%' || $4
         AND e.created_at > $5::timestamptz - interval '2 hours' LIMIT 1`, [c.id, c.site_slug, d.name || "", phone || "§", c.created_at]);
    if (dup.length && phone) {
      await pool.query(`UPDATE business_claims SET status = 'rejected', reviewed_by = 'auto', reviewed_at = now() WHERE id = $1`, [c.id]);
      await pool.query(`UPDATE businesses SET status = 'hidden' WHERE id = $1 AND status = 'pending'`, [c.business_id]);
      duplicates++; if (slow) oldDone++;
      await duplicateNotice(c.site_slug, c.name, d.name || "").catch(() => null);
      continue;
    }
    // one person sending many listings (lead-gen networks) always goes to a person; vetted = that person already said yes
    const { rows: bulk } = await pool.query(`SELECT COUNT(*)::int n FROM business_claims WHERE (lower(name) = lower($1) OR (ip_hash IS NOT NULL AND ip_hash = $3)) AND created_at > $2::timestamptz - interval '24 hours' AND created_at < $2::timestamptz + interval '24 hours'`, [c.name || "", c.created_at, c.ip_hash || null]);
    if (!c.vetted && (bulk[0]?.n || 0) > 3) {
      // a lead-gen network: most of the sender's listings are "<City> <Service>" sites in different cities
      const { rows: theirs } = await pool.query(`SELECT data->>'name' AS name, data->>'city' AS city FROM business_claims WHERE lower(name) = lower($1) AND created_at > now() - interval '7 days'`, [c.name || ""]);
      const cityNamed = theirs.filter((t) => t.city && String(t.name || "").toLowerCase().includes(String(t.city).toLowerCase().split(",")[0].trim())).length;
      const cities = new Set(theirs.map((t) => String(t.city || "").toLowerCase())).size;
      if (theirs.length >= 4 && cities >= 3 && cityNamed / theirs.length >= 0.6) {
        await rejectSender(c.name, { notify: true }).catch(() => null);
        duplicates++; if (slow) oldDone++;
      }
      continue; // otherwise a person decides
    }
    // the business already has its free page (sent before this rule reached the form): not a second free one
    if (!isOld && c.biz_status === "pending") {
      const asked = { name: d.name || "", city: d.city || "", address: d.address, phone: d.phone, website: d.website };
      if (await firstPageOf(asked, c.business_id).catch(() => null)) continue;
    }
    let ok = false;
    if (c.biz_status === "pending") ok = await websiteConfirms(d.website, phone, d.name || "");
    else ok = (!!phone && phone === digits(c.cur_phone)) || (!!hostOf(d.website) && hostOf(d.website) === hostOf(c.cur_website));
    // nobody decided within 24 hours: a single (non-bulk) listing with a phone number goes live anyway,
    // so the owner gets the service without waiting for a person (it was screened for banned topics at submit)
    // (not for the backlog: those must be vetted by hand AND confirmed by their own website: phone or name on it)
    if (!ok && !isOld && phone.length >= 10 && Date.now() - new Date(c.created_at).getTime() > 24 * 3600_000) ok = true;
    if (ok && await applyClaim(c.id).catch(() => false)) {
      await pool.query(`UPDATE business_claims SET reviewed_by = 'auto', reviewed_at = now() WHERE id = $1`, [c.id]);
      approved++; if (slow) oldDone++;
    }
  }
  return { approved, duplicates };
}

/**
 * Someone sent the same business twice: one email, once, with the page that is
 * already live (or waiting) and the paid way to the top of the list.
 */
async function duplicateNotice(siteSlug: string, sender: string, bizName: string) {
  if (!process.env.RESEND_API_KEY || !bizName) return;
  const { rows } = await pool.query(
    `SELECT b.slug, b.status, c.email FROM business_claims c JOIN businesses b ON b.id = c.business_id
      WHERE c.site_slug = $1 AND lower(c.data->>'name') = lower($2) AND b.status IN ('active', 'pending') ORDER BY c.id LIMIT 1`, [siteSlug, bizName]);
  const r = rows[0];
  if (!r?.email || (await import("@/lib/bot-submitter")).isBotSubmitter(r.email)) return;
  await pool.query(`CREATE TABLE IF NOT EXISTS bulk_notices (sender TEXT PRIMARY KEY, sent_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  const { rowCount } = await pool.query(`INSERT INTO bulk_notices (sender) VALUES ($1) ON CONFLICT DO NOTHING`, [`dup:${siteSlug}:${String(r.email).toLowerCase()}`]);
  if (!rowCount) return;
  const { sites } = await import("@/config/sites");
  const { Resend } = await import("resend");
  const site = sites[siteSlug];
  if (!site) return;
  const page = `https://${site.domain}/directory/listing/${r.slug}`;
  const e = (x: string) => x.replace(/</g, "&lt;");
  await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: `${site.name} <contact@alabama-express.com>`, to: r.email, replyTo: process.env.SUBMISSIONS_EMAIL || "ainewss2023@gmail.com",
    subject: `${bizName}: your listing is already ${r.status === "active" ? "live" : "with us"}`.slice(0, 180),
    html: `<p>Hello${sender ? ` ${e(sender)}` : ""},</p><p>We received ${e(bizName)} more than once, so we kept one listing: each business gets <b>one free listing</b> in the ${e(site.state)} Business Directory.${r.status === "active" ? ` It's live here: <a href="${page}">${page}</a>` : " It goes live as soon as it's checked."}</p>
<p>Want to be <b>first in your town</b>? Business Spotlight puts ${e(bizName)} at the top of its field for 12 months, with a profile article: $49, one-time. <a href="https://${site.domain}/directory/join?b=${r.slug}">Get Spotlight</a></p>
<p>${e(site.name)}</p>`,
  }).catch(() => null);
}
