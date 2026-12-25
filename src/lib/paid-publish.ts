import { clearToPublish } from "@/lib/legal-check";
import { mdParagraph, mdSummary } from "@/lib/markdown-lite";
import pool from "@/lib/db";
import { sites } from "@/config/sites";

/**
 * Publish a paid order as an article on its paper: sponsored stories, featured
 * stories, Business Spotlight profiles (clearly labelled as paid, links
 * rel="sponsored") and obituaries. Used by /admin/paid (Publish) and by the
 * cron that auto-publishes Spotlight profiles 24 hours after payment.
 */
export type PaidOrder = {
  id: number; site_slug: string; product: string; title: string; body: string; business: string | null; website: string | null;
  name: string; photo_url: string | null; extra_photos?: string | null; status: string; business_id?: number | null; city?: string | null; cents?: number;
};
const esc = (x: string) => x.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const slugify = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 120);

export async function publishPaidOrder(o: PaidOrder): Promise<string | null> {
  const { rows: s } = await pool.query("SELECT id FROM sites WHERE slug = $1", [o.site_slug]);
  if (!s[0]) return null;
  const site = sites[o.site_slug];
  const monthly = o.product === "monthly_article" || o.product === "news_brief";
  const spotlight = o.product === "spotlight" || o.product === "spotlight_home" || o.product === "spotlight_bundle" || monthly;
  const release = o.product === "press_release";
  const interview = o.product === "owner_interview", opening = o.product === "grand_opening";
  const sponsored = spotlight || release || interview || opening || o.product === "sponsored" || o.product === "featured";
  // Markdown marks pasted from ChatGPT (**bold**, # headings) become real formatting, not symbols on the page
  const parasList = o.body.split(/\n\s*\n/).map((p) => mdParagraph(esc(p.trim()), o.title)).filter(Boolean);
  // the buyer's second and third photos go inside the story, after the 2nd and 4th paragraphs
  let extra: string[] = [];
  try { extra = JSON.parse(o.extra_photos || "[]").filter((u: unknown) => typeof u === "string" && /^https:\/\//.test(u as string)).slice(0, 2); } catch { extra = []; }
  extra.forEach((u, i) => {
    const at = Math.min(parasList.length, 2 + i * 2 + i);
    parasList.splice(at, 0, `<figure><img src="${esc(u)}" alt="${esc(o.title)}" loading="lazy" /></figure>`);
  });
  const paras = parasList.join("\n");
  // a story never runs without a picture: when the buyer sent none, a fitting one is found
  let featured = o.photo_url;
  let credit: string | null = null;
  if (!featured && o.product !== "obituary") {
    try {
      const { findImage } = await import("@/lib/pipeline/images");
      const { storeImage } = await import("@/lib/pipeline/image-store");
      const img = await findImage(o.title, "business", { title: o.title, state: site?.state });
      if (img?.url) { featured = (await storeImage(img.url, o.title).catch(() => null)) || img.url; credit = img.credit || null; }
    } catch { featured = null; }
  }
  let bizLink = "";
  if (spotlight && o.business_id) {
    const { rows: b } = await pool.query("SELECT slug FROM businesses WHERE id = $1", [o.business_id]);
    if (b[0]) bizLink = `\n<p><a href="/directory/listing/${esc(b[0].slug)}">See ${esc(o.business || "the business")} in the ${esc(site?.state || "")} business directory</a></p>`;
  }
  const label = interview
    ? `<p><em>Meet the Owner: sponsored interview. ${esc(o.business || o.name)} paid ${esc(site?.name || "")} to publish it; the answers are the owner's own words.</em></p>`
    : opening
    ? `<p><em>Grand Opening: sponsored announcement from ${esc(o.business || o.name)}. ${esc(site?.name || "")} was paid to publish it.</em></p>`
    : release
    ? `<p><em>Press release from ${esc(o.business || o.name)}, published as submitted. ${esc(o.business || o.name)} paid ${esc(site?.name || "")} to publish it; the newsroom did not write or verify it.</em></p>`
    : spotlight
    ? `<p><em>Business Spotlight: sponsored content. ${esc(o.business || o.name)} paid ${esc(site?.name || "")} to publish this ${monthly ? "article" : "profile"}, written from information the business provided. The newsroom did not report it.</em></p>`
    : `<p><em>Sponsored content from ${esc(o.business || o.name)}. ${esc(site?.name || "")} was paid to publish it; the newsroom did not write it.</em></p>`;
  // law firms: state bar rules expect paid lawyer content to say it is advertising
  let lawyer = false;
  if (o.business_id) {
    const { rows: bc } = await pool.query("SELECT category FROM businesses WHERE id = $1", [o.business_id]).catch(() => ({ rows: [] }));
    lawyer = bc[0]?.category === "lawyers";
  }
  // also law firms that bought without a directory listing (press releases, sponsored stories)
  if (!lawyer && /\b(law firm|law office|attorneys? at law|attorneys?|lawyers?|esq\.|pllc)\b/i.test(`${o.business || ""} ${o.title} ${o.body.slice(0, 600)}`) && /\b(law|attorney|lawyer|legal)\b/i.test(`${o.business || ""} ${o.title}`)) lawyer = true;
  const attorney = lawyer ? `<p><strong>Attorney Advertising.</strong> Prior results do not guarantee a similar outcome.</p>\n` : "";
  // a box with the company's name under releases and sponsored stories: who they are, their site, the business guide
  const company = o.business || (release ? o.name : "");
  const companyBox = sponsored && company && !spotlight
    ? `\n<aside class="pr-offer"><b>About ${esc(company)}</b><br>${esc(company)}${o.website ? ` · <a href="${esc(o.website)}" rel="sponsored noopener" target="_blank">${esc(o.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""))}</a>` : ""}${o.city ? ` · ${esc(String(o.city))}` : ""}<br><a href="/directory?q=${encodeURIComponent(company)}">Find ${esc(company)} in the ${esc(site?.state || "")} Business Guide</a> · <a href="/press-release">Publish your own press release</a></aside>`
    : "";
  const content = sponsored
    ? `${attorney}${label}\n${paras}${o.website && !companyBox ? `\n<p><a href="${esc(o.website)}" rel="sponsored noopener" target="_blank">Visit ${esc(o.business || "the website")}</a></p>` : ""}${companyBox}${bizLink}`
    : paras;
  const slug = `${slugify(o.title)}-${o.id}`;
  const category = sponsored ? "sponsored" : "obituaries";
  await pool.query(
    `INSERT INTO articles (site_id, title, slug, content, summary, category, author, featured_image, published_at, source_url, auto_generated)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,now(),NULL,false) ON CONFLICT (site_id, slug) DO NOTHING`,
    [s[0].id, o.title, slug, content, mdSummary(o.body, o.title), category, release ? "Press Release" : sponsored ? "Sponsored Content" : "Obituary", featured]
  );
  if (credit) await pool.query(`UPDATE articles SET image_credit = $3 WHERE site_id = $1 AND slug = $2`, [s[0].id, slug, credit]).catch(() => null);
  await pool.query("UPDATE paid_orders SET status = 'published', article_slug = $2, published_at = now() WHERE id = $1", [o.id, `${category}/${slug}`]);
  // tell Bing / IndexNow at once (allowed for any page); Google finds it through the news sitemap
  {
    const link = `https://${site?.domain}/${category}/${slug}`;
    const { submitToIndexNow } = await import("@/lib/indexnow");
    const { submitBingUrls } = await import("@/lib/indexing");
    await Promise.all([submitToIndexNow(String(site?.domain), [link]).catch(() => false), submitBingUrls(`https://${site?.domain}`, [link]).catch(() => false)]);
  }
  // the customer gets the live link, in a proper email with share buttons and what to do next
  if (process.env.RESEND_API_KEY && (o as PaidOrder & { email?: string }).email && o.product !== "monthly_article") {
    const { Resend } = await import("resend");
    const { customerEmail, sendCustomer } = await import("@/lib/customer-email");
    await pool.query("UPDATE paid_orders SET upgrade_offered_at = now() WHERE id = $1 AND upgrade_offered_at IS NULL", [o.id]).catch(() => null);
    const link = `https://${site?.domain}/${category}/${slug}`;
    const enc = encodeURIComponent(link), t = encodeURIComponent(o.title);
    // the other states the text itself names (offices, markets), with their papers
    const named = Object.values(sites).filter((x) => x.slug !== o.site_slug && new RegExp(`\\b${x.state}\\b`).test(`${o.title} ${o.body}`)).slice(0, 12);
    const kind = o.product === "obituary" ? "obituary" : release ? "press release" : "story";
    const share = (label: string, href: string, bg: string) => `<a href="${href}" style="display:inline-block;margin:0 6px 8px 0;background:${bg};color:#fff;padding:9px 14px;border-radius:8px;text-decoration:none;font-size:14px;font-weight:bold">${label}</a>`;
    await sendCustomer(new Resend(process.env.RESEND_API_KEY), site?.name || "Express", {
      to: (o as PaidOrder & { email?: string }).email!, replyTo: process.env.SUBMISSIONS_EMAIL || "ainewss2023@gmail.com",
      subject: `${site?.name}: your ${kind} is live – ${o.title}`.slice(0, 180),
      html: customerEmail({
        site: site?.name || "", domain: site?.domain || "", accent: site?.accent,
        title: `Your ${kind} is live`,
        intro: `<p>Hello ${esc(o.name || "")},</p><p>Good news: <b>${esc(o.title)}</b> is now published on ${esc(site?.name || "")}, the ${esc(site?.state || "")} news site. It stays online permanently${release || sponsored ? ", with your link" : ""}.</p>`,
        button: { label: `Read it on ${site?.name}`, href: link },
        body: `<p style="margin:0 0 8px"><b>Share it</b> with your clients and followers:</p>
<p>${share("Facebook", `https://www.facebook.com/sharer/sharer.php?u=${enc}`, "#1877f2")}${share("LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${enc}`, "#0a66c2")}${share("X", `https://twitter.com/intent/tweet?url=${enc}&text=${t}`, "#111")}${share("Email", `mailto:?subject=${t}&body=${enc}`, "#6b7280")}</p>
<p style="font-size:14px;color:#4b5563;word-break:break-all">${link}</p>
<p style="margin:14px 0 0"><a href="https://${site?.domain}/certificate/${category}/${slug}" style="font-weight:bold;color:#0b2545">🏛️ Your Certificate of Publication</a> <span style="color:#6b7280;font-size:14px">(print it or save it as PDF for your records)</span></p>
${["obituary", "spotlight", "spotlight_home", "spotlight_bundle", "featured", "press_release", "sponsored"].includes(o.product) ? `<p style="margin:14px 0 0"><a href="https://${site?.domain}/print/${category}/${slug}" style="font-weight:bold;color:#0b2545">🖼 Your framed article (PDF)</a> <span style="color:#6b7280;font-size:14px">(a newspaper-style plaque for your office wall: print it or save it as PDF)</span></p>` : ""}
${o.product !== "obituary" && o.business && !o.business_id ? `<div style="margin-top:22px;padding:18px;border-radius:12px;background:#0b2545;color:#fff"><p style="margin:0 0 6px;font-weight:bold;font-size:17px">A gift: ${esc(o.business)} in the ${esc(site?.state || "")} Business Guide, free</p><p style="margin:0 0 12px;font-size:15px;color:#e5e7eb">Readers looking for a business like yours search our guide every day. We've already filled in your details: add your firm in one click, and we'll build you a free page with your services, photos and a contact form.</p><a href="https://${site?.domain}/directory/join?name=${encodeURIComponent(o.business)}${o.website ? `&website=${encodeURIComponent(o.website)}` : ""}${(o as PaidOrder & { city?: string }).city ? `&city=${encodeURIComponent(String((o as PaidOrder & { city?: string }).city))}` : ""}" style="display:inline-block;background:#fff;color:#0b2545;padding:11px 20px;border-radius:999px;text-decoration:none;font-weight:bold">Add ${esc(o.business)} free ›</a></div>` : ""}
${["press_release", "sponsored", "featured"].includes(o.product) && named.length > 0 ? `<div style="margin-top:22px;padding:16px;border-radius:12px;background:#f8f5ee"><p style="margin:0 0 6px;font-weight:bold">News for your other offices?</p><p style="margin:0 0 10px;font-size:15px">Your release mentions ${named.length === 1 ? "another state" : `${named.length} other states`}. We have a local news site in ${named.length === 1 ? "it" : "each of them"}, so whenever you have news for an office there, you can publish it in two minutes, $${(Number(o.cents || 4900) / 100).toFixed(0)}:</p><p style="margin:0;font-size:15px;line-height:1.9">${named.map((x) => `<a href="https://${x.domain}/press-release" style="color:#0b2545;font-weight:bold">${esc(x.name)}</a>`).join(" · ")}</p><p style="margin:10px 0 0;font-size:14px;color:#4b5563">Or just reply to this email with your next release and the state, and we'll take care of it.</p></div>` : ""}
${(o as PaidOrder & { addon_spotlight?: string | null }).addon_spotlight && o.business_id ? `<div style="margin-top:22px;padding:16px;border-radius:12px;background:#fff7e0"><p style="margin:0 0 6px;font-weight:bold">⭐ Your Business Spotlight is active for 12 months</p><p style="margin:0;font-size:15px">${esc(o.business || "Your company")} is now at the top of its field in the ${esc(site?.state || "")} Business Guide. <a href="https://${site?.domain}/directory/listing/${encodeURIComponent(String((await pool.query("SELECT slug FROM businesses WHERE id = $1", [o.business_id]).catch(() => ({ rows: [] }))).rows[0]?.slug || ""))}" style="color:#0b2545;font-weight:bold">See your listing ›</a></p></div>` : ""}
${(await agencyButton(o as PaidOrder & { source_info?: string | null }, site?.domain || "")) || `<p style="margin-top:22px"><a href="https://${site?.domain}/directory/owner?t=${await (await import("@/lib/directory-owner")).newOwnerToken(String((o as PaidOrder & { email?: string }).email || ""), o.site_slug).catch(() => "")}" style="display:inline-block;border:2px solid #0b2545;color:#0b2545;padding:10px 18px;border-radius:999px;text-decoration:none;font-weight:bold">Your account ›</a> <span style="color:#6b7280;font-size:14px">your articles, certificate and everything you can do next, in one place</span></p>`}
<p style="margin-top:22px">Thank you for choosing ${esc(site?.name || "")}.</p>`,
      }),
    }).catch(() => null);
  }
  if (((spotlight && !monthly) || (release && (o as PaidOrder & { addon_spotlight?: string | null }).addon_spotlight)) && o.business_id) await pool.query("UPDATE businesses SET article_slug = $2, updated_at = now() WHERE id = $1", [o.business_id, `${category}/${slug}`]).catch(() => null);
  return `${category}/${slug}`;
}

/** Cron: Spotlight profiles go live 24 hours after payment unless the editor declined them. */
export async function autoPublishSpotlights(): Promise<number> {
  const { rows } = await pool.query(`SELECT * FROM paid_orders WHERE product IN ('spotlight', 'spotlight_home', 'spotlight_bundle', 'monthly_article', 'news_brief', 'sponsored', 'featured', 'press_release', 'obituary', 'owner_interview', 'grand_opening') AND status = 'paid' AND auto_publish_at IS NOT NULL AND auto_publish_at < now() LIMIT 20`).catch(() => ({ rows: [] }));
  let n = 0;
  for (const o of rows as PaidOrder[]) {
    // releases, sponsored stories, briefs and obituaries: a legal check first; a hold waits for the editor
    if (["press_release", "sponsored", "featured", "news_brief", "obituary", "owner_interview", "grand_opening"].includes(o.product) && !(await clearToPublish(o as PaidOrder & { id: number; site_slug: string }).catch(() => false))) continue;
    if (await publishPaidOrder(o)) n++;
  }
  return n;
}

/** 24 hours after a paid story, release or obituary: a short delivery report for the customer (what was done, where it is). */
export async function sendDeliveryReports(limit = 20): Promise<number> {
  const { rows } = await pool.query(`SELECT * FROM paid_orders WHERE status = 'published' AND report_at IS NOT NULL AND report_at < now() AND article_slug IS NOT NULL LIMIT $1`, [limit]).catch(() => ({ rows: [] }));
  let n = 0;
  for (const o of rows as (PaidOrder & { email: string; article_slug: string })[]) {
    await pool.query(`UPDATE paid_orders SET report_at = NULL WHERE id = $1`, [o.id]);
    const site = sites[o.site_slug];
    if (!site || !o.email || !process.env.RESEND_API_KEY) continue;
    const link = `https://${site.domain}/${o.article_slug}`;
    const release = o.product === "press_release", obit = o.product === "obituary";
    const { Resend } = await import("resend");
    const { customerEmail, sendCustomer } = await import("@/lib/customer-email");
    const li = (t: string) => `<li style="margin:0 0 6px">✅ ${t}</li>`;
    await sendCustomer(new Resend(process.env.RESEND_API_KEY), site.name, {
      to: o.email, replyTo: process.env.SUBMISSIONS_EMAIL || "ainewss2023@gmail.com",
      subject: `${site.name}: delivery report – ${o.title}`.slice(0, 180),
      html: customerEmail({
        site: site.name, domain: site.domain, accent: site.accent,
        title: "Your delivery report",
        intro: `<p>Hello ${esc(o.name || "")},</p><p>Here is what we did with <b>${esc(o.title)}</b>:</p>
<ul style="padding-left:4px;list-style:none">${li(`Published permanently on <a href="${link}">${esc(site.name)}</a>, the ${esc(site.state)} news site`)}${li(`Listed in the ${obit ? "obituaries" : release ? "press releases" : "sponsored stories"} section and in the site's news sitemap, which search engines read`)}${li("Submitted to Bing, Yahoo and DuckDuckGo through IndexNow, and announced to Google through the sitemap")}${o.website && !obit ? li(`Your link to <a href="${esc(o.website)}">${esc(o.website.replace(/^https?:\/\//, ""))}</a> is in place, as the rules for paid content require (rel=&quot;sponsored&quot;)`) : ""}</ul>`,
        button: { label: "See it live", href: link },
        body: obit ? `<p>Our thoughts are with your family.</p>` : `<p>Need another release published? Reply to this email or publish it in two minutes at <a href="https://${site.domain}/press-release">${site.domain}/press-release</a>. To reach every state at once: <a href="https://${site.domain}/all-50-states">all our state newspapers for $149</a>.</p>`,
      }),
    }).catch(() => null);
    n++;
  }
  return n;
}

/** For an agency's article, the "It's live" email points to the agency panel instead of the owner account. */
async function agencyButton(o: { source_info?: string | null }, domain: string): Promise<string> {
  const m = /^agency:(\d+)/.exec(o.source_info || "");
  if (!m || !domain) return "";
  const { agencyLink } = await import("@/lib/agency-plans");
  return `<p style="margin-top:22px"><a href="${agencyLink(domain, Number(m[1]))}" style="display:inline-block;border:2px solid #0b2545;color:#0b2545;padding:10px 18px;border-radius:999px;text-decoration:none;font-weight:bold">Your agency panel ›</a> <span style="color:#6b7280;font-size:14px">the report and the article as PDF with your logo</span></p>`;
}
