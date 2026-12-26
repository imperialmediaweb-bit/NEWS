import pool from "@/lib/db";
import { sites } from "@/config/sites";
import { catBySlug } from "@/lib/directory-categories";
import { pressPageFor } from "@/config/press-industries";
import { newOwnerToken } from "@/lib/directory-owner";
import { optoutSig } from "@/lib/owner-drip";
import { Resend } from "resend";
import { isBotSubmitter } from "@/lib/bot-submitter";

/**
 * "This month in your field": at most one email a month to an owner, and only
 * when something real happened among the businesses of the same field in the
 * same town (owners who joined, a Spotlight that started, new reviews of
 * their own page). Nothing happened: nothing is sent. Never says who paid for
 * what beyond what the public page already shows (the Spotlight badge).
 * Marketing email under CAN-SPAM: needs NEWSLETTER_POSTAL_ADDRESS.
 */
let ready: Promise<unknown> | null = null;
function schema() {
  ready ??= pool.query(`CREATE TABLE IF NOT EXISTS owner_monthly (business_id INT PRIMARY KEY, sent_at TIMESTAMPTZ NOT NULL DEFAULT now(), checked_at TIMESTAMPTZ NOT NULL DEFAULT now())`).catch(() => { ready = null; });
  return ready;
}

type Row = { id: number; name: string; slug: string; city: string; city_slug: string; category: string; site_slug: string; owner_email: string; tier: string; tier_until: string | null };

export async function sendOwnerMonthly(limit = 30): Promise<number> {
  const postal = process.env.NEWSLETTER_POSTAL_ADDRESS;
  if (!postal || !process.env.RESEND_API_KEY) return 0;
  await schema();
  // owners listed for 2+ weeks, not emailed (or checked) in the last 30 days
  const { rows } = await pool.query<Row>(`
    SELECT b.id, b.name, b.slug, b.city, b.city_slug, b.category, b.site_slug, b.owner_email, b.tier, b.tier_until
      FROM businesses b LEFT JOIN owner_monthly m ON m.business_id = b.id
     WHERE b.claimed AND b.owner_email IS NOT NULL AND NOT b.marketing_optout AND b.status = 'active'
       AND b.created_at < now() - interval '14 days'
       AND (m.business_id IS NULL OR (m.sent_at < now() - interval '30 days' AND m.checked_at < now() - interval '7 days'))
     ORDER BY m.checked_at NULLS FIRST LIMIT $1`, [limit]).catch(() => ({ rows: [] as Row[] }));
  let n = 0;
  for (const b of rows) {
    const site = sites[b.site_slug];
    if (!site) continue;
    if (isBotSubmitter(b.owner_email)) continue;
    const q = async (sql: string) => Number((await pool.query(sql, [b.site_slug, b.city_slug, b.category, b.id]).catch(() => ({ rows: [{ n: 0 }] }))).rows[0]?.n || 0);
    const joined = await q(`SELECT COUNT(*)::int n FROM businesses WHERE site_slug = $1 AND city_slug = $2 AND category = $3 AND id <> $4 AND source = 'owner' AND status = 'active' AND created_at > now() - interval '30 days'`);
    const spot = await q(`SELECT COUNT(*)::int n FROM businesses WHERE site_slug = $1 AND city_slug = $2 AND category = $3 AND id <> $4 AND tier <> 'free' AND tier_until > now() AND tier_until - interval '12 months' > now() - interval '30 days'`);
    const reviews = await q(`SELECT COUNT(*)::int n FROM business_reviews WHERE business_id = $4 AND NOT hidden AND created_at > now() - interval '30 days' AND $1::text IS NOT NULL AND $2::text IS NOT NULL AND $3::text IS NOT NULL`);
    const own = b.tier !== "free" && (!b.tier_until || new Date(b.tier_until) > new Date());
    await pool.query(`INSERT INTO owner_monthly (business_id, sent_at, checked_at) VALUES ($1, '2000-01-01', now()) ON CONFLICT (business_id) DO UPDATE SET checked_at = now()`, [b.id]);
    if (!joined && !(spot && !own) && !reviews) continue;

    const cat = catBySlug(b.category);
    const field = (cat?.name || "businesses").toLowerCase();
    const e = (x: string) => x.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);
    const dash = `https://${site.domain}/directory/owner?t=${await newOwnerToken(b.owner_email, b.site_slug)}`;
    const unsub = `https://${site.domain}/api/directory/unsubscribe?b=${b.id}&s=${optoutSig(b.id)}`;
    const news = [
      joined ? `<li><b>${joined}</b> new ${joined === 1 ? (cat?.one || "business") : field} in ${e(b.city)} joined the ${e(site.state)} Business Directory.</li>` : "",
      spot && !own ? `<li>${spot === 1 ? `A ${e(cat?.one || "business")}` : `${spot} ${e(field)}`} in ${e(b.city)} ${spot === 1 ? "is" : "are"} now Business Spotlight, shown first in the list.</li>` : "",
      reviews ? `<li><b>${reviews}</b> new review${reviews === 1 ? "" : "s"} on your page. <a href="${dash}">Reply in one click</a>.</li>` : "",
    ].join("");
    const html = `<p>Hello,</p><p>This month among ${e(field)} in ${e(b.city)} on ${e(site.name)}:</p><ul>${news}</ul>
${own ? `<p>You're Business Spotlight: ${e(b.name)} stays first in your field in ${e(b.city)}.</p>` : `<p>Want to stay ahead? <b>Business Spotlight</b> puts ${e(b.name)} first in your field in ${e(b.city)} for 12 months ($49).</p>`}
<p>Something new at ${e(b.name)}? Tell ${e(site.state)} in the news: <a href="https://${site.domain}${pressPageFor(b.category)}">publish an article</a> ($49, free writing help).</p>
<p style="margin:22px 0"><a href="${dash}" style="display:inline-block;background:#111;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Open my account</a></p>
<p>${site.name}</p>
<p style="margin-top:28px;font-size:12px;color:#666">${site.name} · ${e(postal)}<br>At most one email a month, only when something happened in your field. <a href="${unsub}">Unsubscribe</a></p>`;
    const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: `${site.name} <contact@alabama-express.com>`, to: b.owner_email, replyTo: process.env.SUBMISSIONS_EMAIL || "ainewss2023@gmail.com",
      subject: `This month among ${field} in ${b.city}`.slice(0, 180), html,
      headers: { "List-Unsubscribe": `<${unsub}>` },
    }).catch((err) => ({ error: err }));
    if (!error) {
      await pool.query(`UPDATE owner_monthly SET sent_at = now() WHERE business_id = $1`, [b.id]);
      n++;
    }
  }
  return n;
}
