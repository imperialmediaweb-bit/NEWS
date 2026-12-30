import crypto from "crypto";
import pool from "@/lib/db";
import { sites } from "@/config/sites";
import { storeOf } from "@/config/stores";
import { check } from "@/lib/deals/fake";
import { readSite } from "@/lib/site-reader";

/**
 * The Snip Squad: readers bring coupons, online stores post their own. Nothing shows before the sender confirms the
 * email and an editor approves it. Same tables for all papers; `scope` says where a coupon shows.
 */
export type SquadRow = {
  id: number; kind: "reader" | "store"; site_slug: string; scope: "us" | "state" | "city"; city: string | null; store: string; host: string | null; url: string | null;
  title: string; details: string | null; code: string | null; ends_at: string; member_id: number | null; name: string | null; email: string; status: string;
  checks: { page: string; code: string; signs: string[] } | null; reason: string | null; created_at: string; decided_at: string | null; worked: number; failed: number; nick?: string | null; has_proof?: boolean; paid_at?: string | null;
};
export const STORE_CENTS = Number(process.env.PRICE_STORE_COUPON_CENTS || 1900);
export const POINTS = { live: 10, vote: 1, votesMax: 20 };

let ready: Promise<unknown> | null = null;
export function squadSchema() {
  ready ??= pool.query(`
    CREATE TABLE IF NOT EXISTS squad_members (id SERIAL PRIMARY KEY, nick TEXT NOT NULL, email TEXT NOT NULL UNIQUE, site_slug VARCHAR(100) NOT NULL, city TEXT, token TEXT NOT NULL UNIQUE,
      confirmed BOOLEAN NOT NULL DEFAULT false, banned BOOLEAN NOT NULL DEFAULT false, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
    CREATE UNIQUE INDEX IF NOT EXISTS squad_members_nick ON squad_members (lower(nick));
    CREATE TABLE IF NOT EXISTS squad_coupons (id SERIAL PRIMARY KEY, kind VARCHAR(10) NOT NULL, site_slug VARCHAR(100) NOT NULL, scope VARCHAR(10) NOT NULL, city TEXT, store TEXT NOT NULL, host TEXT, url TEXT,
      title TEXT NOT NULL, details TEXT, code TEXT, ends_at DATE NOT NULL, member_id INT REFERENCES squad_members(id), name TEXT, email TEXT NOT NULL, status VARCHAR(20) NOT NULL DEFAULT 'unconfirmed',
      proof BYTEA, checks JSONB, reason TEXT, ip_hash TEXT, stripe_session TEXT, paid_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), decided_at TIMESTAMPTZ);
    CREATE INDEX IF NOT EXISTS squad_coupons_live ON squad_coupons (status, ends_at);
    CREATE TABLE IF NOT EXISTS squad_logins (id SERIAL PRIMARY KEY, email_hash TEXT NOT NULL, ip_hash TEXT NOT NULL, at TIMESTAMPTZ NOT NULL DEFAULT now());
    CREATE TABLE IF NOT EXISTS squad_votes (coupon_id INT NOT NULL REFERENCES squad_coupons(id) ON DELETE CASCADE, voter TEXT NOT NULL, worked BOOLEAN NOT NULL, at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (coupon_id, voter));
  `).catch((e) => { ready = null; throw e; });
  return ready;
}

export const squadSig = (id: number) => crypto.createHmac("sha256", process.env.CRON_SECRET || "x").update(`squad:${id}`).digest("hex").slice(0, 32);
export const sigOk = (id: number, s: string) => { const g = squadSig(id); return s.length === g.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(g)); };

/** The sign-in link in the email: good for one hour, only for that account. */
const loginSig = (id: number, until: number) => crypto.createHmac("sha256", process.env.CRON_SECRET || "x").update(`squad-login:${id}:${until}`).digest("hex").slice(0, 40);
export const loginLink = (id: number) => { const until = Math.floor(Date.now() / 1000) + 3600; return `/api/squad?login=${id}&e=${until}&s=${loginSig(id, until)}`; };
export function loginOk(id: number, until: number, s: string) {
  const g = loginSig(id, until);
  return Number.isInteger(id) && until > Date.now() / 1000 && s.length === g.length && /^[a-f0-9]+$/.test(s) && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(g));
}

const COUPON_SITES = /(^|\.)(retailmenot|coupons?|couponfollow|couponcabin|couponchief|couponbirds|dealspotr|groupon|slickdeals|brads ?deals|offers|promocodes|promocodie|joinhoney|capitaloneshopping|rakuten|simplycodes|wethrift|hotdeals|knoji|goodshop|savings|dealcatcher|valpak|krazycouponlady|dealnews|worthepenny|couponxoo|tenereteam|discountreactor)\.[a-z.]{2,6}$/i;
const SHORT = /(^|\.)(bit\.ly|tinyurl\.com|t\.co|goo\.gl|ow\.ly|is\.gd|buff\.ly|cutt\.ly|rebrand\.ly|shorturl\.at|amzn\.to|linktr\.ee|lnkd\.in|rb\.gy|t\.ly)$/i;
const SOCIAL = /(^|\.)(facebook\.com|fb\.com|instagram\.com|tiktok\.com|x\.com|twitter\.com|reddit\.com|youtube\.com|pinterest\.com|t\.me|whatsapp\.com)$/i;

/** The address without tracking tags, or why it cannot be used. */
export function cleanUrl(raw: string): { url: string; host: string } | { error: string } {
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`); } catch { return { error: "That link does not look right. Copy it from the store’s page." }; }
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(host) || u.username || u.port) return { error: "That link does not look right. Copy it from the store’s page." };
  if (COUPON_SITES.test(host)) return { error: "That link goes to a coupon site. Please send the page on the store’s own website." };
  if (SHORT.test(host)) return { error: "Short links hide where they go. Please send the full address of the store’s page." };
  if (SOCIAL.test(host)) return { error: "Please send the page on the store’s own website, not a social media post." };
  for (const k of Array.from(u.searchParams.keys())) if (/^(utm_|aff|ref|irclick|clickid|sid|pid|cjevent|gclid|fbclid|msclkid|ranmid|ransiteid|raneaid|tag$|partner|subid|awc)/i.test(k)) u.searchParams.delete(k);
  u.protocol = "https:"; u.hash = "";
  return { url: u.toString().slice(0, 500), host };
}

const TWO = /\.(co|com|org|net)\.[a-z]{2}$/;
/** shop.example.com -> example.com */
export const rootOf = (host: string) => host.split(".").slice(TWO.test(host) ? -3 : -2).join(".");

const flat = (x: string) => x.toLowerCase().replace(/\.(com|net|org|co|shop)\b/g, "").replace(/\b(int|inc|llc|us|usa)\b/g, "").replace(/[^a-z0-9]/g, "");
/** Every firm that has sent us a link through the partner network, joined to the ones we applied to (src/config/stores.ts). */
async function joined() {
  const { rows } = await pool.query<{ advertiser: string }>(`SELECT DISTINCT advertiser FROM cj_offers`).catch((e) => { if (e?.code === "42P01") return { rows: [] as Array<{ advertiser: string }> }; throw e; });
  return rows.map((r) => ({ name: r.advertiser.replace(/\.com$|\s+INT$/i, ""), key: flat(r.advertiser) })).filter((r) => r.key.length > 2);
}
function ruleOf(firms: Array<{ name: string; key: string }>, store: string, host: string | null, code: string | null): string | null {
  const label = host ? rootOf(host).split(".")[0] : "", own = storeOf(store) || (label ? storeOf(label.replace(/-/g, " ")) : null), a = flat(store), b = flat(label);
  const firm = own || firms.find((f) => f.key === a || f.key === b || (f.key.length > 5 && (a.includes(f.key) || b.includes(f.key))));
  if (firm && code) return `${firm.name} sends us its codes itself, so we cannot take one from readers. A sale without a code is fine.`;
  return own?.noOffers ? `${own.name} writes its own offers, so we cannot take one from readers.` : null;
}
/** Partner contracts: only the codes the store itself sends us, and some stores want none of their offers in our words. */
export const partnerRule = async (store: string, host: string | null, code: string | null) => ruleOf(await joined(), store, host, code);

/** What we can check by ourselves before an editor looks: the page opens, the code is on it, no warning sign in the words. */
export async function autoCheck(r: Pick<SquadRow, "url" | "code" | "title" | "details" | "store">) {
  const page = r.url ? await readSite(r.url).catch(() => null) : null, words = `${r.title}. ${r.details || ""}`;
  return {
    page: !r.url ? "No link sent" : page ? `Opens: ${page.url}`.slice(0, 200) : "We could not read it; open it by hand",
    code: !r.code ? "No code" : page ? (page.text.toLowerCase().includes(r.code.toLowerCase()) ? "The code is on the page" : "The code is NOT on the page") : "Not checked",
    signs: check(words).signs,
  };
}

/** Coupons that show on a paper today. */
export async function squadLive(site: string) {
  await squadSchema();
  const { rows } = await pool.query<SquadRow>(
    `SELECT c.id, c.kind, c.site_slug, c.scope, c.city, c.store, c.host, c.url, c.title, c.details, c.code, to_char(c.ends_at, 'YYYY-MM-DD"T"12:00:00"Z"') ends_at, c.member_id, c.paid_at, m.nick,
            (SELECT count(*) FROM squad_votes v WHERE v.coupon_id = c.id AND v.worked)::int worked, (SELECT count(*) FROM squad_votes v WHERE v.coupon_id = c.id AND NOT v.worked)::int failed
       FROM squad_coupons c LEFT JOIN squad_members m ON m.id = c.member_id
      WHERE c.status = 'live' AND c.ends_at >= current_date AND (c.scope = 'us' OR c.site_slug = $1) ORDER BY c.decided_at DESC LIMIT 60`, [site]);
  // a store can become a partner after a reader's code went live: from that day the code is not shown
  const firms = rows.some((r) => r.kind === "reader") ? await joined() : [];
  return rows.filter((r) => r.kind === "store" || !ruleOf(firms, r.store, r.host, r.code));
}

export type Snipper = { nick: string; state: string; city: string | null; live: number; points: number };
/** Points: 10 for each coupon that went live, 1 for each reader it worked for (20 a coupon at most). Removed coupons count nothing. */
export async function topSnippers(site: string | null, limit = 10): Promise<Snipper[]> {
  await squadSchema();
  const { rows } = await pool.query(
    `SELECT m.nick, m.site_slug, m.city, count(*)::int live, (count(*) * ${POINTS.live} + sum(LEAST(${POINTS.votesMax}, w.n)) * ${POINTS.vote})::int points
       FROM squad_coupons c JOIN squad_members m ON m.id = c.member_id CROSS JOIN LATERAL (SELECT count(*) n FROM squad_votes v WHERE v.coupon_id = c.id AND v.worked) w
      WHERE c.status IN ('live','ended') AND c.kind = 'reader' AND NOT m.banned AND ($1::text IS NULL OR m.site_slug = $1) GROUP BY m.id ORDER BY points DESC, min(c.decided_at) LIMIT $2`, [site, limit]);
  return rows.map((r) => ({ nick: r.nick, city: r.city, live: r.live, points: r.points, state: sites[r.site_slug]?.state || "" }));
}

/** One answer a reader. Three or more "it did not", and twice as many as "it worked": off the page until an editor looks again. */
export async function voteSquad(id: number, voter: string, worked: boolean) {
  await squadSchema();
  await pool.query(`INSERT INTO squad_votes (coupon_id, voter, worked) SELECT $1, $2, $3 WHERE EXISTS (SELECT 1 FROM squad_coupons WHERE id = $1 AND status = 'live') ON CONFLICT (coupon_id, voter) DO UPDATE SET worked = EXCLUDED.worked, at = now()`, [id, voter, worked]);
  await pool.query(`UPDATE squad_coupons c SET status = 'review', reason = 'Readers said it does not work' FROM (SELECT count(*) FILTER (WHERE worked) y, count(*) FILTER (WHERE NOT worked) n FROM squad_votes WHERE coupon_id = $1) v WHERE c.id = $1 AND c.status = 'live' AND v.n >= 3 AND v.n > 2 * v.y`, [id]);
}

export async function mine(token: string) {
  await squadSchema();
  const { rows: m } = await pool.query(`SELECT id, nick, banned FROM squad_members WHERE token = $1`, [token]);
  if (!m[0]) return null;
  const { rows } = await pool.query(`SELECT c.id, c.store, c.title, c.status, c.reason, c.ends_at < current_date AS over, (SELECT count(*) FROM squad_votes v WHERE v.coupon_id = c.id AND v.worked)::int worked FROM squad_coupons c WHERE c.member_id = $1 AND c.status <> 'unconfirmed' ORDER BY c.id DESC LIMIT 30`, [m[0].id]);
  const points = rows.filter((r) => r.status === "live").reduce((n, r) => n + POINTS.live + Math.min(POINTS.votesMax, r.worked) * POINTS.vote, 0);
  return { nick: m[0].nick as string, banned: m[0].banned as boolean, points: m[0].banned ? 0 : points, coupons: rows.map((r) => ({ id: r.id, store: r.store, title: r.title, status: r.status === "live" && r.over ? "ended" : r.status, reason: r.status === "rejected" ? r.reason : null, worked: r.worked })) };
}

/** live = shows; reject = with a reason the sender sees; fake = the person is out and every coupon they brought comes down. */
export async function decide(id: number, action: string, reason: string) {
  await squadSchema();
  if (action === "live") return (await pool.query(`UPDATE squad_coupons SET status = 'live', reason = NULL, decided_at = now(), proof = NULL WHERE id = $1 AND status IN ('review','rejected') RETURNING id`, [id])).rowCount;
  if (action === "reject") return (await pool.query(`UPDATE squad_coupons SET status = 'rejected', reason = $2, decided_at = now(), proof = NULL WHERE id = $1 AND status IN ('review','live') RETURNING id`, [id, reason || "We could not confirm it with the store."])).rowCount;
  if (action === "fake") {
    const { rows } = await pool.query(`UPDATE squad_coupons SET status = 'rejected', reason = 'Fake', decided_at = now(), proof = NULL WHERE id = $1 RETURNING member_id`, [id]);
    if (rows[0]?.member_id) {
      await pool.query(`UPDATE squad_members SET banned = true WHERE id = $1`, [rows[0].member_id]);
      await pool.query(`UPDATE squad_coupons SET status = 'rejected', reason = COALESCE(reason, 'Removed with the account'), proof = NULL WHERE member_id = $1 AND status IN ('live','review','unconfirmed')`, [rows[0].member_id]);
    }
    return rows.length;
  }
  return 0;
}

export async function queue(status = "review"): Promise<SquadRow[]> {
  await squadSchema();
  const { rows } = await pool.query(`SELECT c.id, c.kind, c.site_slug, c.scope, c.city, c.store, c.host, c.url, c.title, c.details, c.code, to_char(c.ends_at, 'YYYY-MM-DD"T"12:00:00"Z"') ends_at, c.member_id, c.name, c.email, c.status, c.checks, c.reason, c.created_at, c.decided_at, c.paid_at, c.proof IS NOT NULL has_proof, m.nick,
      (SELECT count(*) FROM squad_votes v WHERE v.coupon_id = c.id AND v.worked)::int worked, (SELECT count(*) FROM squad_votes v WHERE v.coupon_id = c.id AND NOT v.worked)::int failed
    FROM squad_coupons c LEFT JOIN squad_members m ON m.id = c.member_id WHERE c.status = $1 ORDER BY c.id DESC LIMIT 100`, [status]);
  return rows;
}
