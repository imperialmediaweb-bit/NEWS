import pool from "@/lib/db";
import { Resend } from "resend";
import { llmJson } from "@/lib/llm-json";
import { sites } from "@/config/sites";
type SiteConfig = (typeof sites)[string];
import { DIR_CATEGORIES } from "@/lib/directory-categories";
import { sendCustomer } from "@/lib/customer-email";
import { autoList } from "@/lib/inbox-autolist";

/**
 * Automatic answers on contact@{paper}: every message still reaches the newsroom inbox (the Email
 * Worker forwards it first); this only answers the routine ones. Directory requests get the right
 * link, or the change itself when it clearly comes from the business; link-building requests get
 * the sponsored offer. Anything else (press, readers, officials, customers, complaints, anything
 * unclear) is left for a person. Limits: one answer per sender per day, 60 a day in all, never to
 * a no-reply address, to our own domains or in answer to an automatic message.
 */
let ready: Promise<unknown> | null = null;
function schema() {
  ready ??= pool.query(`CREATE TABLE IF NOT EXISTS contact_inbox (id SERIAL PRIMARY KEY, site_slug TEXT, sender TEXT, subject TEXT,
    kind TEXT, action TEXT, detail TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`).catch((e) => { ready = null; throw e; });
  return ready;
}

const DAILY_TOTAL = 60;
const OUR = () => Object.values(sites).map((s) => s.domain.toLowerCase());
const hostOf = (u?: string | null) => { try { return new URL(String(u)).hostname.replace(/^www\./, "").toLowerCase(); } catch { return ""; } };
const e = (x: string) => x.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);

type Mail = { from: string; fromName: string; subject: string; text: string; autoSubmitted: boolean; listMail: boolean; inReplyTo: string };
type Verdict = {
  kind: "listing_add" | "listing_update" | "link_request" | "pr_agency" | "other";
  business?: string; city?: string; website?: string; category?: string;
  address?: string; zip?: string; phone?: string; hours?: string; description?: string; no_address?: boolean; wanted_category?: string;
  changes?: { hours?: string; phone?: string; website?: string; address?: string; description?: string; remove_address?: boolean };
  listing_url?: string;
};

let DRY = false;
async function log(site: string, m: Mail, kind: string, action: string, detail = "") {
  if (DRY) return;
  await pool.query(`INSERT INTO contact_inbox (site_slug, sender, subject, kind, action, detail) VALUES ($1,$2,$3,$4,$5,$6)`,
    [site, m.from, m.subject.slice(0, 300), kind, action, detail.slice(0, 2000)]).catch(() => null);
}

export async function handleContactMail(site: SiteConfig, m: Mail, dry = false): Promise<{ kind: string; action: string; detail?: string }> {
  await schema();
  DRY = dry;
  const from = m.from.toLowerCase();
  const fromDomain = from.split("@")[1] || "";
  // never answer machines, ourselves, or a reply to one of our answers (no loops)
  if (!from.includes("@") || m.autoSubmitted || m.listMail || /^(no-?reply|mailer-daemon|postmaster|bounce|notifications?)@/.test(from)
    || OUR().includes(fromDomain) || /media-chief\.com$/.test(fromDomain) || /^re:/i.test(m.subject) || m.inReplyTo) {
    await log(site.slug, m, "skip", "left for the newsroom", "automatic, ours or a reply");
    return { kind: "skip", action: "none" };
  }
  const { rows: today } = await pool.query(`SELECT COUNT(*)::int n, COUNT(*) FILTER (WHERE sender = $1)::int mine FROM contact_inbox WHERE action LIKE 'answered%' AND created_at > now() - interval '24 hours'`, [from]);
  if ((today[0]?.mine || 0) >= 1 || (today[0]?.n || 0) >= DAILY_TOTAL) {
    await log(site.slug, m, "limit", "left for the newsroom", "daily limit");
    return { kind: "limit", action: "none" };
  }

  const cats = DIR_CATEGORIES.map((c) => `${c.slug} (${c.name})`).join(", ");
  const v = await llmJson<Verdict>(`You sort emails sent to the contact address of ${site.name}, a ${site.state} local news site with a free business directory. Read the email and answer only JSON.

kind:
- "listing_add": a business asks to be added to the business directory / business guide.
- "listing_update": a business asks to change its existing directory listing (hours, phone, website, address, description).
- "link_request": someone asks us to add a link to their website in one of our news articles, or offers guest posts, SEO or link exchange.
- "pr_agency": a PR agency, publicist, marketing agency or company sends a press release for publication, or asks about publishing press releases or sponsored articles, rates, advertising or media kits.
- "other": anything else (news tips from readers, readers, officials, complaints, payments, legal, media, corrections to news articles, anything unclear). Also "other" when the sender is NOT the business of the listing: someone asking to remove their name, brand or trademark from another business's listing, reporting that a listing is wrong, closed or not theirs, or any dispute between businesses.

Also give: business (name), city, website (URL), category (the closest slug from: ${cats}), listing_url (a ${site.domain} directory link if quoted), and for listing_update the requested "changes" (hours always as day ranges like "Mon–Fri 9 AM–6 PM; Sat 9 AM–4 PM; Sun closed", "daily" written as "Mon–Sun"; when they ask to remove or hide the street address set "remove_address": true and leave "address" out; never put instructions like "remove ..." in a field).

From: ${m.fromName} <${m.from}>
Subject: ${m.subject}
Text:
${m.text.slice(0, 6000)}

For listing_add also give what the email itself states, and nothing else: "address" (street only), "zip", "phone", "hours" (day ranges as above), "description" (their own description, shortened to 2-3 sentences, third person, no prices, no superlatives), "no_address": true when they ask for no street address (service-area business), and "wanted_category": the category name they ask for when none of the listed slugs fits (then "category" is still the closest slug).

Answer only JSON: {"kind": "...", "business": "", "city": "", "website": "", "category": "", "listing_url": "", "changes": {}, "address": "", "zip": "", "phone": "", "hours": "", "description": "", "no_address": false, "wanted_category": ""}`, 800).catch(() => null);
  if (!v?.kind || v.kind === "other") {
    await log(site.slug, m, v?.kind || "unknown", "left for the newsroom");
    return { kind: v?.kind || "unknown", action: "none" };
  }
  const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
  if (!resend) return { kind: v.kind, action: "no email key" };
  const reply = async (html: string, action: string, detail = "") => {
    if (dry) return { kind: v.kind, action, detail: `${detail} | ${html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 400)}` };
    await sendCustomer(resend, site.name, { to: m.from, replyTo: `contact@${site.domain}`, subject: `Re: ${m.subject}`.slice(0, 180), html: `${html}<p>${e(site.name)}</p>` });
    await log(site.slug, m, v.kind, `answered: ${action}`, detail);
    return { kind: v.kind, action };
  };

  if (v.kind === "pr_agency") {
    return reply((await import("@/lib/offers")).prOffersHtml(site), "pr_offer");
  }
  if (v.kind === "link_request") {
    return reply(`<p>Hello,</p><p>Thanks for reaching out. We don't add links to other websites in our news articles. If you'd like to publish a sponsored article with a link to your site, you can do it here for $49: <a href="https://${site.domain}/sponsored-posts">https://${site.domain}/sponsored-posts</a></p>`, "sponsored offer");
  }

  // the listing they mean: by the link they quote, else by name (and website) in this paper's guide
  const slugFromUrl = `${v.listing_url || ""} ${m.text}`.match(/\/directory\/listing\/([a-z0-9-]+)/)?.[1];
  const { rows: found } = await pool.query(
    `SELECT id, name, slug, city, website, owner_email, claimed FROM businesses WHERE site_slug = $1 AND status <> 'hidden'
       AND (slug = $2 OR (lower(name) = lower($3) AND ($4 = '' OR city ILIKE $4)) OR ($5 <> '' AND website ILIKE '%' || $5 || '%')) LIMIT 10`,
    [site.slug, slugFromUrl || "", v.business || "", v.city || "", hostOf(v.website)]).catch(() => ({ rows: [] as Record<string, any>[] })); // eslint-disable-line @typescript-eslint/no-explicit-any
  // the exact link wins; else one match, or the one in the town they name
  // a branch in another town (same name or website) is a different listing, not the one they mean
  const townOk = (x: Record<string, any>) => !v.city || String(x.city || "").toLowerCase() === String(v.city).toLowerCase() // eslint-disable-line @typescript-eslint/no-explicit-any
    || String(x.slug).endsWith(`-${String(v.city).toLowerCase().replace(/[^a-z0-9]+/g, "-")}`);
  const b = found.find((x) => slugFromUrl && x.slug === slugFromUrl)
    || (found.length === 1 ? (townOk(found[0]) ? found[0] : null) : found.filter((x) => v.city && townOk(x))[0] || null);
  const page = b ? `https://${site.domain}/directory/listing/${b.slug}` : "";
  const joinUrl = `https://${site.domain}/directory/join`;
  const catName = DIR_CATEGORIES.find((c) => c.slug === v.category)?.name;
  const ownerHow = `To edit it yourself any time (hours, photos, description), open <a href="https://${site.domain}/directory/owner">https://${site.domain}/directory/owner</a> and enter the email of the listing's owner; you'll get a login link.`;

  if (v.kind === "listing_add") {
    if (b) return reply(`<p>Hello,</p><p>${e(b.name)} is already in the ${e(site.state)} Business Guide: <a href="${page}">${page}</a></p><p>${b.owner_email ? ownerHow : `To manage it, use "Claim your business" on the page; it's free.`}</p>`, "already listed", page);
    // a business that checks out on its own (own domain, an established website showing its name) is listed right away
    const made = await autoList(site, from, v, dry).catch(() => ({ why: "check failed" } as { slug?: string; why?: string; category?: string; unclaimed?: boolean }));
    if (made.slug) {
      const url = `https://${site.domain}/directory/listing/${made.slug}`;
      const listedAs = DIR_CATEGORIES.find((c) => c.slug === made.category)?.name || "";
      const wanted = String(v.wanted_category || "").trim().slice(0, 80);
      return reply(`<p>Hello,</p><p>${made.unclaimed ? `The free listing for ${e(String(v.business || "").trim())}` : "Your free listing"} is live in the ${e(site.state)} Business Guide: <a href="${url}">${url}</a></p><p>It is listed under ${e(listedAs)}${wanted && wanted.toLowerCase() !== listedAs.toLowerCase() ? `, the closest category we have today; we've noted your request for "${e(wanted)}"` : ""}. We took the details from your email and ${made.unclaimed ? "the business's" : "your"} website.</p><p>${made.unclaimed ? `The page has no owner yet. The business can take it over for free with "Claim your business" on the page, and then edit everything (hours, photos, description).` : ownerHow}</p>${(await import("@/lib/offers")).offersHtml(site)}`, "listed", `${url}${wanted ? ` | wanted category: ${wanted}` : ""}`);
    }
    if (dry && made.why) return { kind: v.kind, action: "join form", detail: `not listed automatically: ${made.why} | asked: ${JSON.stringify({ business: v.business, city: v.city, website: v.website, category: v.category, wanted: v.wanted_category })}` };
    if (!dry && made.why) await log(site.slug, m, "listing_add", "not listed automatically", `${made.why}${v.wanted_category ? ` | wanted category: ${v.wanted_category}` : ""}`);
    return reply(`<p>Hello,</p><p>Thanks for writing. Free listings in the ${e(site.state)} Business Guide are added by the business itself, here: <a href="${joinUrl}">${joinUrl}</a>${catName ? ` (category: ${e(catName)})` : ""}. It takes about two minutes, and you can edit the listing any time from your owner account.</p>`, "join form");
  }

  // listing_update: done for them only when the email comes from the business's own domain or its owner email
  if (!b) return reply(`<p>Hello,</p><p>Thanks for writing. We couldn't find that listing for sure. Please send us its link, or add the business for free here: <a href="${joinUrl}">${joinUrl}</a></p>`, "listing not found");
  const theirs = (b.owner_email && b.owner_email.toLowerCase() === from) || (fromDomain && hostOf(b.website) === fromDomain);
  if (!theirs) return reply(`<p>Hello,</p><p>Thanks for writing. For security we only change a listing at the request of its owner. ${b.owner_email ? ownerHow : `Please use "Claim your business" on <a href="${page}">the page</a> (free): once it's yours, you can edit everything yourself.`}</p>`, "owner check", page);
  const c = v.changes || {};
  const sets: string[] = [], vals: unknown[] = [b.id];
  const put = (col: string, val?: string, max = 300) => { if (val && String(val).trim()) { vals.push(String(val).trim().slice(0, max)); sets.push(`${col} = $${vals.length}`); } };
  const real = (x?: string) => (x && !/\b(remove|delete|hide|leave .* off)\b/i.test(x) ? x : undefined);
  put("hours", real(c.hours)); put("phone", real(c.phone), 40); put("address", real(c.address)); put("description", real(c.description), 2000);
  // a service-area business: no street address and no map pin
  if (c.remove_address) sets.push("address = NULL", "lat = NULL", "lon = NULL");
  // a new website only on the sender's own domain
  if (c.website && hostOf(c.website) === fromDomain) put("website", c.website);
  if (!sets.length) return reply(`<p>Hello,</p><p>Thanks for writing. ${ownerHow}</p><p>Your listing: <a href="${page}">${page}</a></p>`, "owner login", page);
  // from the business's own domain: the listing becomes theirs (owner email, claimed), so a later import can't undo the fix
  if (!b.owner_email) { vals.push(from); sets.push(`owner_email = $${vals.length}`); }
  sets.push("claimed = TRUE");
  if (!dry) await pool.query(`UPDATE businesses SET ${sets.join(", ")}, updated_at = now() WHERE id = $1`, vals);
  return reply(`<p>Hello,</p><p>Done: your listing is updated (${sets.map((s) => s.split(" = ")[0]).join(", ")}): <a href="${page}">${page}</a></p><p>${ownerHow}</p>`, "listing updated", `${page} ${JSON.stringify(c)}`);
}

export async function recentContactLog(limit = 50) {
  await schema();
  const { rows } = await pool.query(`SELECT site_slug, sender, subject, kind, action, detail, created_at FROM contact_inbox ORDER BY id DESC LIMIT $1`, [limit]);
  return rows;
}
