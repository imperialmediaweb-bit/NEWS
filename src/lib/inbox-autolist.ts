import pool from "@/lib/db";
import { sites } from "@/config/sites";
type SiteConfig = (typeof sites)[string];
import { catBySlug } from "@/lib/directory-categories";

/**
 * A free listing asked for by email is created automatically only when the business checks out
 * on its own, with no human: its website is at least six months old, names the state and shows
 * the business name. Then who wrote decides whose page it is:
 *  - from the business's own domain, or an address its website publishes: the listing is theirs;
 *  - anyone else (an agency, a Gmail address): listed only if the website also shows the phone
 *    in the email, and with no owner, so the business can claim it; a street address is kept
 *    only if the website shows it.
 * Anything else goes on as before: the sender gets the join form, the newsroom the email.
 */
const FREE_MAIL = /^(gmail|googlemail|yahoo|ymail|outlook|hotmail|live|msn|aol|icloud|me|mac|proton|protonmail|pm|gmx|mail|zoho|yandex|comcast|att|verizon|sbcglobal|bellsouth|cox|charter|earthlink)\.[a-z.]+$/;
const hostOf = (u?: string | null) => { try { return new URL(String(u)).hostname.replace(/^www\./, "").toLowerCase(); } catch { return ""; } };
const publicHost = (h: string) => h.includes(".") && !/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.|\[)/.test(h) && !/^\d+(\.\d+){3}$/.test(h);
const DAILY = Number(process.env.INBOX_AUTOLIST_PER_DAY || 10);

export type AutoAsk = { business?: string; city?: string; website?: string; category?: string; address?: string; zip?: string; phone?: string; hours?: string; description?: string; no_address?: boolean; wanted_category?: string };

async function domainAgeDays(host: string): Promise<number | null> {
  const root = host.split(".").slice(-2).join("."), tld = root.split(".").pop() || "";
  // the registry's own RDAP for the common endings, then the public redirector
  const urls = [
    ...(tld === "com" || tld === "net" ? [`https://rdap.verisign.com/${tld}/v1/domain/${root}`] : []),
    ...(tld === "org" ? [`https://rdap.publicinterestregistry.org/rdap/domain/${root}`] : []),
    `https://rdap.org/domain/${root}`,
  ];
  for (const u of urls) {
    const r = await fetch(u, { signal: AbortSignal.timeout(8000), redirect: "follow", headers: { accept: "application/rdap+json, application/json", "user-agent": "Mozilla/5.0 (compatible; ExpressDirectory/1.0)" } }).catch(() => null);
    if (!r?.ok) continue;
    const j = (await r.json().catch(() => null)) as { events?: Array<{ eventAction?: string; eventDate?: string }> } | null;
    const reg = j?.events?.find((e) => e.eventAction === "registration")?.eventDate;
    if (reg) return (Date.now() - new Date(reg).getTime()) / 864e5;
  }
  return null;
}

/** The listing's slug when it was created, or the reason it was not (for the log). */
export async function autoList(site: SiteConfig, from: string, v: AutoAsk, dry: boolean): Promise<{ slug?: string; why?: string; category?: string; unclaimed?: boolean }> {
  if (process.env.INBOX_AUTOLIST === "0") return { why: "off" };
  const fromDomain = from.split("@")[1] || "";
  const name = String(v.business || "").trim().slice(0, 160), city = String(v.city || "").trim().slice(0, 120);
  const cat = catBySlug(String(v.category || ""));
  if (!name || !city || !cat) return { why: "name, town or category missing" };
  if (!fromDomain) return { why: "no sender" };
  const freeMail = FREE_MAIL.test(fromDomain);
  const webHost = hostOf(v.website) || (freeMail ? "" : fromDomain);
  if (!publicHost(webHost)) return { why: "no public website" };
  const { rows: cnt } = await pool.query(`SELECT COUNT(*)::int n FROM contact_inbox WHERE action = 'answered: listed' AND created_at > now() - interval '24 hours'`).catch(() => ({ rows: [{ n: 0 }] }));
  if ((cnt[0]?.n || 0) >= DAILY) return { why: "daily limit of automatic listings" };
  const age = await domainAgeDays(webHost);
  if (age === null || age < 180) return { why: age === null ? "website age unknown" : `website is ${Math.round(age)} days old` };
  const res = await fetch(`https://${webHost}/`, { signal: AbortSignal.timeout(12000), redirect: "follow", headers: { "user-agent": "Mozilla/5.0 (compatible; ExpressDirectory/1.0)" } }).catch(() => null);
  if (!res?.ok || !publicHost(hostOf(res.url))) return { why: "website did not open" };
  const html = (await res.text().catch(() => "")).slice(0, 600000);
  const text = html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").toLowerCase();
  // theirs only from the site's own domain, or an address the site publishes ("website by agency.com" is not enough)
  const theirs = !freeMail && (webHost === fromDomain || html.toLowerCase().includes(from.toLowerCase()));
  const words = name.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !/^(llc|inc|the|and|company|corp|ltd)$/.test(w));
  if (!words.length || words.filter((w) => text.includes(w)).length < Math.ceil(words.length * 0.6)) return { why: "the website does not show the business name" };
  // the business belongs to this paper's state: its website names the state, or an address ending in "TX 75001"
  const st = site.state.toLowerCase(), ab = String(site.stateAbbr || "").toLowerCase();
  if (!text.includes(st) && !(ab && new RegExp(`[,\\s]${ab}[\\s,.]+\\d{5}`).test(text))) return { why: `the website does not mention ${site.state}` };
  const { bannedReason } = await import("@/lib/paid");
  if (bannedReason(name, String(v.description || ""), v.website || "")) return { why: "not accepted in the directory" };
  const digits = String(v.phone || "").replace(/\D/g, "").slice(-10);
  const phoneOk = digits.length === 10 && new RegExp(`(?<!\\d)${digits.slice(0, 3)}\\D{0,3}${digits.slice(3, 6)}\\D{0,3}${digits.slice(6)}(?!\\d)`).test(html);
  if (!theirs && !phoneOk) return { why: "not from the business's own address, and its website does not show the phone in the email" };
  const flat = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const street = v.no_address ? "" : String(v.address || "").trim().slice(0, 200);
  const address = street && (theirs || flat(text).includes(flat(street))) ? street : null;
  const { mdStrip } = await import("@/lib/markdown-lite");
  const { humanToOsm } = await import("@/lib/opening-hours");
  const description = mdStrip(String(v.description || "")).replace(/https?:\/\/\S+/g, "").trim().slice(0, 700) || null;
  const hours = v.hours ? humanToOsm(String(v.hours)).slice(0, 300) || null : null;
  if (dry) return { slug: "(dry run)", category: cat.slug, unclaimed: !theirs };
  const { dirSchema, uniqueSlug } = await import("@/lib/directory");
  const { slugOf } = await import("@/lib/topic-page");
  await dirSchema();
  const slug = await uniqueSlug(site.slug, name, slugOf(city));
  const { rows } = await pool.query(
    `INSERT INTO businesses (site_slug, slug, name, category, city, city_slug, address, zip, phone, website, description, hours, owner_email, source, status, claimed)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'owner','active',$13::text IS NOT NULL) RETURNING slug`,
    [site.slug, slug, name, cat.slug, city, slugOf(city), address, /^\d{5}$/.test(String(v.zip || "")) ? v.zip : null,
     phoneOk ? String(v.phone).slice(0, 40) : null, `https://${webHost}/`, description, hours, theirs ? from : null]);
  return { slug: rows[0]?.slug, category: cat.slug, unclaimed: !theirs };
}
