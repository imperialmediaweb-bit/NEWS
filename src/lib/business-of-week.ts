import pool from "@/lib/db";
import { sites } from "@/config/sites";
import { catBySlug } from "@/lib/directory-categories";
import { expressScore } from "@/lib/express-score";
import { parseHours, rangeText, DAY_NAMES } from "@/lib/opening-hours";
import type { Business } from "@/lib/directory";

/**
 * "Business of the Week": once a week per paper, a short factual story about one owner-confirmed
 * business, chosen by Express Score and reviews (nobody can pay for it; a business is featured at
 * most once a year). Built only from the listing: no language model, no stock photo; the cover is a card in the paper's colours. The owner
 * gets an email with share buttons, which brings readers back to the paper.
 */
const AUTHOR = "Business Guide Editors";
const PER_RUN = Number(process.env.BOTW_PER_RUN || 10);
const esc = (s: string) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// 5756359470 → (575) 635-9470; anything that isn't a plain US number stays as typed
const usPhone = (p: string) => { const d = p.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, ""); return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : p; };
const slugify = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 90);

// the story's cover: a card in the paper's colours with the business's name (see /api/directory/botw-cover)
const coverUrl = (domain: string, slug: string) => `https://${domain}/api/directory/botw-cover?b=${encodeURIComponent(slug)}`;

/** Stories published before the cover existed used the owner's photo; give them the cover. Idempotent. */
async function coverBackfill() {
  const { rows } = await pool.query(
    `SELECT a.id, w.site_slug, b.slug FROM business_of_week w JOIN businesses b ON b.id = w.business_id
       JOIN sites s ON s.slug = w.site_slug JOIN articles a ON a.site_id = s.id AND a.slug = w.article_slug
      WHERE a.featured_image IS NULL OR a.featured_image NOT LIKE '%/api/directory/botw-cover%' LIMIT 100`).catch(() => ({ rows: [] }));
  for (const r of rows as { id: number; site_slug: string; slug: string }[]) {
    const site = sites[r.site_slug];
    if (site) await pool.query(`UPDATE articles SET featured_image = $1 WHERE id = $2`, [coverUrl(site.domain, r.slug), r.id]).catch(() => null);
  }
}

/**
 * Paint the cover's background with OpenAI (one image per story, the trade and town in the paper's
 * colours, no text or faces), a few per run so publishing never waits on it. The cover card lays the
 * name over it; the story's image link gets a new version so caches pick the painted one up.
 */
const PAINT_PER_RUN = Number(process.env.BOTW_PAINT_PER_RUN || 3);
async function paintCovers() {
  if (!process.env.OPENAI_API_KEY || process.env.BOTW_PAINT === "0") return;
  const { r2Ready, r2Put, r2Url } = await import("@/lib/r2");
  if (!r2Ready()) return;
  const { packPrompt } = await import("@/lib/photo-pack");
  const { rows } = await pool.query(
    `SELECT w.id, w.site_slug, w.article_slug, b.slug, b.category, b.city FROM business_of_week w JOIN businesses b ON b.id = w.business_id
      WHERE w.cover_art IS NULL AND w.paint_tries < 3 ORDER BY w.created_at DESC LIMIT $1`, [PAINT_PER_RUN]);
  await Promise.all((rows as { id: number; site_slug: string; article_slug: string; slug: string; category: string; city: string }[]).map(async (r) => {
    await pool.query(`UPDATE business_of_week SET paint_tries = paint_tries + 1 WHERE id = $1`, [r.id]);
    try {
      const res = await fetch("https://api.openai.com/v1/images/generations", {
        method: "POST", headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: process.env.KIT_IMAGE_MODEL || "gpt-image-2.5-flare", prompt: packPrompt(r, r.site_slug), size: "1536x1024", quality: process.env.BOTW_PAINT_QUALITY || "medium", n: 1 }),
        signal: AbortSignal.timeout(240000),
      });
      const j = (await res.json().catch(() => ({}))) as { data?: Array<{ b64_json?: string }> };
      const b64 = j.data?.[0]?.b64_json;
      if (!res.ok || !b64) return;
      const sharp = (await import("sharp")).default;
      const jpg = await sharp(Buffer.from(b64, "base64")).resize({ width: 1200, height: 630, fit: "cover" }).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
      const k = `botw/${r.site_slug}/${r.id}-${Date.now().toString(36)}.jpg`;
      await r2Put(k, new Uint8Array(jpg), "image/jpeg");
      await pool.query(`UPDATE business_of_week SET cover_art = $2 WHERE id = $1`, [r.id, r2Url(k)]);
      const site = sites[r.site_slug];
      if (site) await pool.query(`UPDATE articles a SET featured_image = $1 FROM sites s WHERE s.slug = $2 AND a.site_id = s.id AND a.slug = $3`,
        [`${coverUrl(site.domain, r.slug)}&v=${r.id}a`, r.site_slug, r.article_slug]);
    } catch { /* tried again next run, at most three times */ }
  }));
}

export async function publishBusinessOfWeek(): Promise<number> {
  if (process.env.BUSINESS_OF_WEEK === "0") return 0;
  await pool.query(`CREATE TABLE IF NOT EXISTS business_of_week (id SERIAL PRIMARY KEY, business_id INT NOT NULL, site_slug VARCHAR(100) NOT NULL, article_slug TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await pool.query(`ALTER TABLE business_of_week ADD COLUMN IF NOT EXISTS cover_art TEXT, ADD COLUMN IF NOT EXISTS paint_tries INT NOT NULL DEFAULT 0`);
  await coverBackfill();
  await paintCovers().catch(() => null);
  const { rows: due } = await pool.query(
    `SELECT s.id, s.slug FROM sites s
      WHERE NOT EXISTS (SELECT 1 FROM business_of_week w WHERE w.site_slug = s.slug AND w.created_at > now() - interval '7 days')
      ORDER BY random() LIMIT $1`, [PER_RUN]);
  let made = 0;
  for (const s of due) {
    const site = sites[s.slug];
    if (!site) continue;
    const { rows: cands } = await pool.query(
      `SELECT * FROM businesses b WHERE b.site_slug = $1 AND b.status = 'active' AND b.parent_id IS NULL AND b.claimed AND b.description IS NOT NULL AND length(b.description) >= 80
         AND NOT EXISTS (SELECT 1 FROM business_of_week w WHERE w.business_id = b.id AND w.created_at > now() - interval '365 days')
       ORDER BY b.rating_count DESC, b.updated_at DESC LIMIT 60`, [s.slug]);
    if (!cands.length) continue;
    const best = (cands as Business[]).map((b) => ({ b, score: expressScore(b).total })).sort((x, y) => y.score - x.score || y.b.rating_count - x.b.rating_count)[0];
    const b = best.b, cat = catBySlug(b.category);
    const week = parseHours(b.hours);
    const rating = b.rating_count ? b.rating_sum / b.rating_count : 0;
    const when = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
    const title = `Business of the Week: ${b.name}, ${b.city}`;
    const slug = slugify(`business-of-the-week-${b.name}-${b.city}-${new Date().toISOString().slice(0, 10)}`);
    const page = `/directory/listing/${b.slug}`;
    const parts = [
      `<p><b>${esc(b.city)}, ${esc(site.stateAbbr)}</b> — ${esc(b.name)}, ${cat ? `${/^[aeiou]/i.test(cat.one) ? "an" : "a"} ${esc(cat.one)} in ${esc(b.city)}` : `a business in ${esc(b.city)}`}, is the ${esc(site.name)} Business Guide's Business of the Week for ${esc(when)}.</p>`,
      `<p>In its own words, from its listing: “${esc(String(b.description).replace(/\s+/g, " ").slice(0, 600))}”</p>`,
      `<h2>Why it was chosen</h2><p>Each week the Business Guide features one business that confirmed its details, with a strong Express Score, the guide's 0-100 measure built from verified reader reviews, a complete profile and owner verification. ${esc(b.name)} scores <b>${best.score}</b>.${b.rating_count ? ` Readers rate it <b>${rating.toFixed(1)} out of 5</b> in ${b.rating_count} verified review${b.rating_count === 1 ? "" : "s"}.` : ""} Nobody can pay to be Business of the Week.</p>`,
      week ? `<h2>Hours</h2><ul>${DAY_NAMES.map((d, i) => `<li>${d}: ${esc(rangeText(week[i]))}</li>`).join("")}</ul>` : "",
      `<h2>Find it</h2><p>${b.address ? `${esc(b.address)}, ` : ""}${esc(b.city)}, ${esc(site.stateAbbr)}${b.phone ? ` · ${esc(usPhone(b.phone))}` : ""}${b.website ? ` · <a href="${esc(b.website)}" rel="nofollow noopener">website</a>` : ""}</p>`,
      `<p><a href="${page}">See ${esc(b.name)} in the Business Guide</a>, read reviews or leave your own. Know a business that deserves it? <a href="/directory">Browse the ${esc(site.state)} Business Guide</a>.</p>`,
    ].filter(Boolean);
    const summary = `${b.name} in ${b.city} is the ${site.name} Business Guide's Business of the Week, chosen by Express Score from listings confirmed by the business.`;
    const ins = await pool.query(
      `INSERT INTO articles (site_id, title, slug, content, summary, category, author, featured_image, published_at, source_url, auto_generated, image_credit, source_count)
       VALUES ($1, $2, $3, $4, $5, 'business', $6, $7, now(), NULL, true, NULL, NULL) ON CONFLICT (site_id, slug) DO NOTHING RETURNING slug`,
      [s.id, title, slug, parts.join("\n"), summary.slice(0, 300), AUTHOR, coverUrl(site.domain, b.slug)]).catch(() => ({ rows: [] }));
    if (!ins.rows[0]) continue;
    await pool.query(`INSERT INTO business_of_week (business_id, site_slug, article_slug) VALUES ($1, $2, $3)`, [b.id, s.slug, slug]);
    made++;
    await congratulate(site, b, slug).catch(() => null);
  }
  return made;
}

async function congratulate(site: (typeof sites)[string], b: Business, slug: string) {
  const email = (b as { owner_email?: string | null }).owner_email;
  if (!process.env.RESEND_API_KEY || !email) return;
  const url = `https://${site.domain}/business/${slug}`;
  const { customerEmail, sendCustomer } = await import("@/lib/customer-email");
  const { Resend } = await import("resend");
  const share = (href: string, label: string) => `<a href="${href}" style="display:inline-block;margin:4px 6px 4px 0;padding:8px 14px;border-radius:999px;background:#111;color:#fff;text-decoration:none;font-weight:bold;font-size:14px">${label}</a>`;
  await sendCustomer(new Resend(process.env.RESEND_API_KEY), site.name, {
    to: email, subject: `${b.name} is ${site.name}'s Business of the Week`,
    html: customerEmail({ site: site.name, domain: site.domain, title: "Congratulations: you're Business of the Week",
      intro: `<p><b>${esc(b.name)}</b> is this week's Business of the Week in the ${esc(site.name)} Business Directory, chosen from listings confirmed by the business, by Express Score. Nobody can pay for it.</p><p>Share it with your customers:</p><p>${share(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`, "Facebook")}${share(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`, "LinkedIn")}${share(`https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(`We're ${site.name}'s Business of the Week!`)}`, "X")}</p>`,
      button: { label: "Read the story", href: url },
      body: `<p>Want more? Tell your story in your own words with a <a href="https://${site.domain}/meet-the-owner?b=${b.slug}">Meet the Owner interview</a>, or stay on top all year with <a href="https://${site.domain}/directory/join?b=${b.slug}">Business Spotlight</a>.</p>` }),
  });
}
