import { sites } from "@/config/sites";
import { XMLParser } from "fast-xml-parser";
import pool from "@/lib/db";
import { US_STATES } from "@/lib/cj-places";
import { CJ_PIDS } from "@/config/cj-pids";
import { STORES, storeOf } from "@/config/stores";
import { CARMEL_STATES, PAGE_PROGRAMS, affiliatePids, affiliateRule, programOf, type Program } from "@/config/affiliates";

/**
 * Offers from the CJ programs that accepted us (Link Search API, 25 calls a minute).
 * CJ_TOKEN = personal access token, only in Railway. Programs, pages, places and PIDs: src/config/affiliates.ts
 * https://developers.cj.com/docs/rest-apis/link-search
 */
const API = "https://link-search.api.cj.com/v2/link-search";
const PER_PAGE = 100, MAX_PAGES = 15;

export type CjLink = {
  id: string; advertiser: string; category: string; kind: "offer" | "link"; title: string; code: string | null;
  url: string; starts: string | null; ends: string | null; program: Program | "store" | null; dest: string;
};

const clean = (v: unknown) => {
  const s = String(v ?? "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  return /^(null|n\/a|none)$/i.test(s) ? "" : s;
};
/** CJ dates are UTC. undefined = there is a date we cannot read, so the offer is left out. */
function when(v: unknown): string | null | undefined {
  const s = clean(v);
  if (!s || /^ongoing$/i.test(s)) return null;
  const iso = s.match(/^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d))?/), us = s.match(/^(\d\d?)\/(\d\d?)\/(\d{4})/);
  const t = iso ? Date.UTC(+iso[1], +iso[2] - 1, +iso[3], +(iso[4] ?? 0), +(iso[5] ?? 0)) : us ? Date.UTC(+us[3], +us[1] - 1, +us[2]) : NaN;
  return isNaN(t) ? undefined : new Date(t).toISOString();
}

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@", parseTagValue: false, stopNodes: ["*.link-code-html", "*.link-code-javascript", "*.ad-content"] });
const PROMO = /coupon|sale|discount|free shipping|seasonal/i;

export function parseLinks(xml: string): { total: number; count: number; links: CjLink[] } {
  const doc = parser.parse(xml), root = doc?.["cj-api"]?.links;
  if (root === undefined) throw new Error(`CJ answered without a list: ${clean(xml).slice(0, 160)}`);
  const found: Record<string, unknown>[] = [];
  const walk = (n: unknown) => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (!n || typeof n !== "object") return;
    const o = n as Record<string, unknown>;
    if (o["link-id"]) found.push(o); else Object.values(o).forEach(walk);
  };
  walk(root);
  const links = found.flatMap((o): CjLink[] => {
    const url = String(o.clickUrl ?? o.clickURL ?? "").replace(/&amp;/g, "&").trim(), advertiser = clean(o["advertiser-name"]), name = clean(o["link-name"]), about = clean(o.description);
    const starts = when(o["promotion-start-date"]), ends = when(o["promotion-end-date"]), countries = clean(o["targeted-countries"]), language = clean(o.language);
    if (!/^https:\/\//.test(url) || !advertiser || !name || starts === undefined || ends === undefined) return [];
    if (clean(o["relationship-status"]).toLowerCase() !== "joined" || (language && !/^en/i.test(language)) || (countries && !/\b(US|USA|United States)\b/i.test(countries))) return [];
    const code = clean(o["coupon-code"]) || null, category = clean(o.category);
    return [{
      id: clean(o["link-id"]), advertiser, category, kind: code || PROMO.test(clean(o["promotion-type"])) ? "offer" : "link",
      title: offerTitle(about.length >= 15 && about.length <= 160 ? about : name, code).slice(0, 200), code, url, starts, ends, program: programOf(advertiser), dest: clean(o.destination),
    }];
  });
  return { total: Number(root?.["@total-matched"]) || 0, count: found.length, links };
}

/** How surely a link opens the front page of this very store: some programs send links for several shops. */
const plain = (l: CjLink, store = storeOf(l.advertiser)?.name || l.advertiser) => {
  let front = false, own = false;
  const key = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, "");
  try { const u = new URL(l.dest); front = /^\/(affiliates\/?)?$/.test(u.pathname); own = key(u.hostname).includes(key(store).slice(0, 8)); } catch { /* no readable destination */ }
  return (own ? 8 : 0) + (front ? 4 : 0) + (/home ?page|general|evergreen|main site/i.test(l.title) ? 2 : 0) + (l.kind === "link" ? 1 : 0);
};
/** "code:SAVE12. 12% off." reads "12% off": the code has its own box on the coupon */
export function offerTitle(raw: string, code: string | null) {
  const m = code ? /^(?:use |promo |coupon )*code\s*:?\s*(\S+?)[.,:;]?\s+(\S.*)$/i.exec(raw) : null;
  return m && m[1].toLowerCase() === code!.toLowerCase() && /\d ?%|\$ ?\d/.test(m[2]) ? m[2].replace(/^(?:for|to get)\s+/i, "").replace(/\.$/, "") : raw;
}
/** An offer without a code has to name what the reader gets. */
const saves = (l: CjLink) => !!l.code || /\d ?%|\$ ?\d+ off|\boff\b|\bsave\b|\bfree\b|half price|clearance|\bsale\b/i.test(l.title);

let ready: Promise<unknown> | null = null;
const schema = () => (ready ??= pool.query(`CREATE TABLE IF NOT EXISTS cj_offers (
  pid VARCHAR(20) NOT NULL, id VARCHAR(40) NOT NULL, advertiser VARCHAR(200) NOT NULL, category VARCHAR(200) NOT NULL DEFAULT '', kind VARCHAR(10) NOT NULL, title TEXT NOT NULL, code VARCHAR(100),
  url TEXT NOT NULL, starts_at TIMESTAMPTZ, ends_at TIMESTAMPTZ, program VARCHAR(20) NOT NULL, seen_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (pid, id));
  CREATE TABLE IF NOT EXISTS cj_votes (offer_id VARCHAR(40) NOT NULL, voter VARCHAR(64) NOT NULL, worked BOOLEAN NOT NULL, at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (offer_id, voter))`).catch((e) => { ready = null; throw e; }));

async function importPid(pid: string, token: string) {
  const all = new Map<string, CjLink>();
  let total = 0, read = 0, complete = false;
  for (let page = 1; page <= MAX_PAGES; page++) {
    const q = new URLSearchParams({ "website-id": pid, "advertiser-ids": "joined", "link-type": "Text Link", "records-per-page": String(PER_PAGE), "page-number": String(page) });
    const res = await fetch(`${API}?${q}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(30000) });
    const body = await res.text();
    // a normal answer while every application is still pending
    if (res.status === 400 && /No Joined Advertisers/i.test(body)) { complete = true; break; }
    if (!res.ok) throw new Error(`CJ ${res.status}: ${clean(body).split(token).join("***").slice(0, 200)}`);
    const r = parseLinks(body);
    total = r.total; read += r.count;
    r.links.forEach((l) => all.set(l.id, l));
    if (!r.count || read >= total) { complete = true; break; }
    await new Promise((ok) => setTimeout(ok, 2600)); // CJ allows 25 calls a minute
  }
  const found = Array.from(all.values()), list = found.flatMap((l) => (l.program ? [l] : l.kind === "offer" && saves(l) ? [{ ...l, advertiser: storeOf(l.advertiser)?.name || l.advertiser, program: "other" as Program }] : [])).filter((l) => !(l.kind === "offer" && storeOf(l.advertiser)?.noOffers));
  // each known store also gets its plainest link, for the list of partner stores
  for (const st of STORES) {
    const best = found.filter((l) => !l.code && !l.ends && storeOf(l.advertiser) === st && !/\btest\b/i.test(l.title) && !l.dest.includes("{") && plain(l) >= 5).sort((a, b) => plain(b) - plain(a) || a.title.length - b.title.length)[0];
    if (best) list.push({ ...best, id: `s${best.id}`, kind: "link", program: "store" });
  }
  // nothing is removed unless CJ answered; a cut-off list only drops what has been gone for two days
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    if (list.length) await c.query(
      `INSERT INTO cj_offers (pid, id, advertiser, category, kind, title, code, url, starts_at, ends_at, program, seen_at)
       SELECT $2, x.id, left(x.advertiser,200), left(x.category,200), x.kind, x.title, left(x.code,100), x.url, x.starts, x.ends, x.program, now()
         FROM jsonb_to_recordset($1::jsonb) AS x(id text, advertiser text, category text, kind text, title text, code text, url text, starts timestamptz, ends timestamptz, program text)
       ON CONFLICT (pid, id) DO UPDATE SET advertiser=EXCLUDED.advertiser, category=EXCLUDED.category, kind=EXCLUDED.kind, title=EXCLUDED.title, code=EXCLUDED.code, url=EXCLUDED.url,
         starts_at=EXCLUDED.starts_at, ends_at=EXCLUDED.ends_at, program=EXCLUDED.program, seen_at=now()`, [JSON.stringify(list), pid]);
    await c.query(`DELETE FROM cj_offers WHERE pid = $1 AND seen_at < now()${complete ? "" : " - interval '2 days'"}`, [pid]);
    await c.query("COMMIT");
  } catch (e) { await c.query("ROLLBACK").catch(() => null); throw e; } finally { c.release(); }
  const approved: Record<string, { offers: number; links: number; program: string }> = {};
  for (const l of found) { const b = (approved[l.advertiser] ??= { offers: 0, links: 0, program: l.program || "other: offers on /deals only" }); if (l.kind === "offer") b.offers++; else b.links++; }
  return { pid, matched: total, kept: list.length, complete, approved };
}

let running = false;
/** One at a time: two at once would pass CJ's limit of 25 calls a minute. */
export async function importCj() {
  if (running) return { ok: false as const, error: "an import is already running" };
  running = true;
  try { return await importAll(); } finally { running = false; }
}

async function importAll() {
  const token = process.env.CJ_TOKEN?.trim();
  if (!token) return { ok: false as const, error: "CJ_TOKEN is not set on this service" };
  await schema();
  const properties = [];
  // the papers that have waited longest go first, so a restart in the middle never leaves the same ones out
  const { rows } = await pool.query(`SELECT pid, max(seen_at) AS at FROM cj_offers GROUP BY 1`);
  const at = new Map(rows.map((r) => [r.pid as string, new Date(r.at).getTime()]));
  for (const pid of affiliatePids().sort((a, b) => (at.get(a) || 0) - (at.get(b) || 0))) {
    // one paper's error does not stop the others
    properties.push(await importPid(pid, token).catch((e) => { console.error(`[cj] ${pid}`, String(e).slice(0, 200)); return { pid, error: String(e).slice(0, 200) }; }));
    await new Promise((ok) => setTimeout(ok, 2600));
  }
  return { ok: true as const, properties };
}

/**
 * What CJ would give the papers that are not on yet; nothing is saved and nothing shows. One call a paper, 25 a minute.
 * `same`: the paper's links are Florida's with only the property id changed.
 */
export async function checkPids(from: number, count: number) {
  const token = process.env.CJ_TOKEN?.trim();
  if (!token) return { ok: false as const, error: "CJ_TOKEN is not set on this service" };
  const ask = async (pid: string) => {
    const q = new URLSearchParams({ "website-id": pid, "advertiser-ids": "joined", "link-type": "Text Link", "records-per-page": String(PER_PAGE), "page-number": "1" });
    const res = await fetch(`${API}?${q}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(30000) });
    const body = await res.text();
    if (!res.ok) throw new Error(`CJ ${res.status}: ${clean(body).split(token).join("***").slice(0, 160)}`);
    return parseLinks(body);
  };
  const [home] = affiliatePids(), base = new Map((await ask(home)).links.map((l) => [l.id, l.url.split(home).join("PID")]));
  const papers = [];
  for (const [site, pid] of Object.entries(CJ_PIDS).slice(from, from + Math.min(20, count))) {
    await new Promise((ok) => setTimeout(ok, 2600));
    try {
      const r = await ask(pid), by: Record<string, number> = {};
      r.links.forEach((l) => { by[l.advertiser] = (by[l.advertiser] || 0) + 1; });
      papers.push({ site, pid, total: r.total, by, same: r.links.length === base.size && r.links.every((l) => l.url.includes(pid) && base.get(l.id) === l.url.split(pid).join("PID")) });
    } catch (e) { papers.push({ site, pid, error: String(e).slice(0, 200) }); }
  }
  return { ok: true as const, florida: base.size, papers };
}

/** site_city_page, so CJ's reports say which page earned. CJ cuts at 64 characters; letters, digits, - and _ are safe. */
export function withSid(url: string, site: string, city: string, page: string) {
  const u = new URL(url);
  u.searchParams.set("sid", [site, city, page].map((x) => x.toLowerCase().replace(/[^a-z0-9-]+/g, "-")).join("_").slice(0, 64));
  return u.toString();
}

/** An offer that names another place ("CityPASS New York") does not belong in this city's guide. */
export function fitsPlace(title: string, city: string, state: string) {
  if (new RegExp(`\\b(${city}|${state})\\b`, "i").test(title)) return true;
  return !US_STATES.some((p) => p !== state && new RegExp(`\\b${p}\\b`, "i").test(title));
}

export type PartnerOffer = { id: string; advertiser: string; title: string; code: string | null; url: string; ends_at: string | null; program: Program; worked: number; failed: number };
/** Live offers of approved partners for one page: at most two per advertiser, plus one plain link for partners with no offer now. */
export async function partnerOffers(o: { site: string; state: string; city: string; citySlug: string; page: string; max?: number; perAdvertiser?: number }): Promise<{ offers: PartnerOffer[]; links: PartnerOffer[]; total: number }> {
  const none = { offers: [], links: [], total: 0 }, rule = affiliateRule(o.site, o.citySlug), programs = PAGE_PROGRAMS[o.page];
  if (!rule.on || !rule.pid || !programs || (rule.pages && !rule.pages.includes(o.page))) return none;
  await schema();
  const { rows } = await pool.query(
    `SELECT id, advertiser, kind, title, code, url, ends_at, program, coalesce(v.worked, 0)::int AS worked, coalesce(v.failed, 0)::int AS failed FROM cj_offers
       LEFT JOIN (SELECT offer_id, count(*) FILTER (WHERE worked) AS worked, count(*) FILTER (WHERE NOT worked) AS failed FROM cj_votes WHERE at > now() - interval '30 days' GROUP BY 1) v ON v.offer_id = id
      WHERE pid = $2 AND program = ANY($3) AND (starts_at IS NULL OR starts_at <= now()) AND (ends_at IS NULL OR ends_at > now()) AND seen_at > now() - interval '4 days'
      ORDER BY (coalesce(v.failed, 0) >= 3 AND coalesce(v.failed, 0) > coalesce(v.worked, 0)), array_position($3, program::text), (title ~* $1) DESC, (code IS NOT NULL) DESC, ends_at ASC NULLS LAST, length(title), id`, [`\\m(${o.city}|${o.state})\\M`, rule.pid, programs]);
  const fit = (rows as Array<PartnerOffer & { kind: string }>)
    .filter((r) => fitsPlace(r.title, o.city, o.state) && !rule.hide?.some((h) => r.advertiser.toLowerCase().includes(h.toLowerCase())))
    .map((r) => ({ ...r, url: withSid(r.url, o.site, o.citySlug, o.page) }));
  const n: Record<string, number> = {};
  const live = fit.filter((r) => r.kind === "offer"), offers = live.filter((r) => (n[r.advertiser] = (n[r.advertiser] || 0) + 1) <= (o.perAdvertiser ?? 2)).slice(0, o.max ?? 6);
  const have = new Set(offers.map((x) => x.advertiser)), links: PartnerOffer[] = [];
  for (const r of fit) if (r.kind === "link" && !have.has(r.advertiser)) { have.add(r.advertiser); links.push(r); }
  return { offers, links: links.slice(0, 8), total: live.length };
}

/** Stories where a tours link would be out of place, and the ones it suits. */
const NOT_FOR_TOURS = /\b(shot|shoot|kill|dead|dies|died|death|fatal|crash|wreck|collision|arrest|charged|charges|indict|murder|homicide|manslaughter|police|sheriff|deputy|deputies|trooper|court|judge|trial|sentenc|convict|guilty|lawsuit|sues|sued|missing|assault|stabb|overdose|victim|abuse|rape|sex offender|fraud|scam|robber|burglar|theft|stolen|suspect|accused|jail|prison|inmate|crime|gun|drug|fire|wildfire|flood|tornado|hurricane|storm|evacuat|outage|recall|election|governor|senate|senator|legislat|lawmaker|veto|bill\b|tax|budget|layoff|bankrupt|obituar|funeral|shelter|homeless|immigration|deport|injur|hospitalized|drown|body found|investigat)/i;
const FOR_TOURS = /\b(festival|concert|parade|museum|zoo|aquarium|beach|beaches|state park|theme park|weekend|things to do|tour|tours|cruise|boat|restaurant|food|brewery|winery|fair|exhibit|exhibition|fireworks|new year|holiday lights|events?|attraction|trail|boardwalk|riverwalk|art walk|farmers market|live music|tickets|rodeo|carnival|gasparilla)\b/i;
export const suitsTours = (title: string, category: string) => !NOT_FOR_TOURS.test(title) && (FOR_TOURS.test(title) || /^life$/i.test(category));

/**
 * A GetYourGuide link for one town, for the box under a fitting story: the approved CJ link of the paper's
 * property, pointed at the town's tours and tagged with site_city_article. Null where the paper is off or CJ has none.
 */
export async function tourLink(site: string, state: string, city: string, citySlug: string): Promise<string | null> {
  const rule = affiliateRule(site, citySlug);
  if (!rule.on || !rule.pid || (rule.pages && !rule.pages.includes("article")) || rule.hide?.some((h) => /getyourguide/i.test(h.replace(/\s+/g, "")))) {
    // a paper with no CJ property: GetYourGuide's own partner id, one for every paper, when it is set
    const gyg = process.env.AFF_GYG_ID;
    return gyg ? `https://www.getyourguide.com/s/?q=${encodeURIComponent(`${city}, ${state}`)}&partner_id=${encodeURIComponent(gyg)}&cmp=${encodeURIComponent(`${site}_${citySlug}_article`.slice(0, 64))}` : null;
  }
  await schema();
  const { rows } = await pool.query(
    `SELECT url FROM cj_offers WHERE pid = $1 AND program = 'tours' AND kind = 'link' AND advertiser ~* 'get ?your ?guide' AND (ends_at IS NULL OR ends_at > now()) AND seen_at > now() - interval '4 days' ORDER BY id LIMIT 1`, [rule.pid]);
  if (!rows[0]) return null;
  const u = new URL(withSid(rows[0].url, site, citySlug, "article"));
  const to = new URL("https://www.getyourguide.com/s/"); to.searchParams.set("q", `${city}, ${state}`);
  u.searchParams.set("url", to.toString());
  return u.toString();
}

/** The partner stores of a paper that CJ lists as joined, in the order of src/config/stores.ts. */
export async function partnerStores(site: string, slot = "store") {
  const rule = affiliateRule(site, "");
  if (!rule.on || !rule.pid) return [];
  await schema();
  const { rows } = await pool.query(`SELECT advertiser, url FROM cj_offers WHERE pid = $1 AND program = 'store' AND seen_at > now() - interval '4 days' ORDER BY id`, [rule.pid]);
  return STORES.flatMap((s) => { const r = rows.find((x) => storeOf(x.advertiser) === s); return r ? [{ name: s.name, group: s.group, what: s.what, href: withSid(r.url, site, "deals", slot) }] : []; });
}

/** What CJ sends for one paper, title by title, to read before it shows. Nothing is saved. */
export async function lookPid(pid: string, who: string) {
  const token = process.env.CJ_TOKEN?.trim(), out: string[] = [], firms: Record<string, number> = {};
  let total = 0;
  if (!token) return { ok: false as const, error: "CJ_TOKEN is not set on this service" };
  for (let page = 1; page <= MAX_PAGES; page++) {
    const q = new URLSearchParams({ "website-id": pid, "advertiser-ids": "joined", "link-type": "Text Link", "records-per-page": String(PER_PAGE), "page-number": String(page) });
    const res = await fetch(`${API}?${q}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(`CJ ${res.status}`);
    const xml = await res.text(), r = parseLinks(xml);
    total = r.total;
    // every firm CJ names, also those whose links we leave out (other language or country)
    for (const m of Array.from(xml.matchAll(/<advertiser-name>([^<]*)<\/advertiser-name>/g))) firms[m[1]] = (firms[m[1]] || 0) + 1;
    r.links.filter((l) => l.advertiser.toLowerCase().includes(who.toLowerCase())).forEach((l) => out.push(`${l.advertiser} | ${l.kind} | ${l.title.slice(0, 110)} | ${l.code || ""} | ${l.ends?.slice(0, 10) || ""} | ${l.dest.slice(0, 80)} | ${plain(l)}`));
    if (!r.count || page * PER_PAGE >= r.total) break;
    await new Promise((ok) => setTimeout(ok, 2600));
  }
  return { ok: true as const, total, firms, out };
}

/** Carmel's plain link, only on the papers of the states it serves. */
export async function rideLink(site: string, state: string, slot = "ride"): Promise<string | null> {
  const rule = affiliateRule(site, "");
  if (!rule.on || !rule.pid || !CARMEL_STATES.includes(state)) return null;
  await schema();
  const { rows } = await pool.query(`SELECT url FROM cj_offers WHERE pid = $1 AND kind = 'link' AND advertiser ~* 'carmel ?limo' AND (ends_at IS NULL OR ends_at > now()) AND seen_at > now() - interval '4 days' ORDER BY id LIMIT 1`, [rule.pid]);
  return rows[0] ? withSid(rows[0].url, site, "deals", slot) : null;
}

type CouponRow = { advertiser: string; title: string; code: string | null; url: string; ends_at: string | Date | null };
export function couponBox(rows: CouponRow[]): string {
  if (!rows.length) return "";
  const e = (x: string) => x.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  const until = (d: string | Date) => new Date(d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" });
  return `<aside class="pr-offer noskim"><b>Active now</b><ul>${rows.map((r) => `<li><b>${e(r.advertiser)}:</b> ${e(r.title)}${r.code ? ` Code: <b>${e(r.code)}</b>.` : ""}${r.ends_at ? ` Ends ${until(r.ends_at)}.` : ""} <a href="${e(r.url)}" target="_blank" rel="sponsored nofollow noopener" data-track="partner_offer">Use this offer</a></li>`).join("")}</ul></aside>`;
}

/**
 * Plain links to a partner's own site inside a story (citypass.com, getyourguide.com) become the paper's approved
 * CJ link to that same page, tagged site_guide_article and marked as sponsored. On a paper with no CJ property,
 * or when CJ lists no link, the link stays a plain one to the partner, marked nofollow.
 */
const PARTNER_SITES: [RegExp, string][] = [[/^(?:www\.)?citypass\.com$/i, "city ?pass"], [/^(?:www\.)?getyourguide\.com$/i, "get ?your ?guide"]];
export async function partnerHrefs(html: string, site: string, page = "article"): Promise<string> {
  if (!/href="https:\/\/(?:www\.)?(?:citypass|getyourguide)\.com/i.test(html)) return html;
  const rule = affiliateRule(site, "");
  const on = !!rule.on && !!rule.pid && (!rule.pages || rule.pages.includes("article"));
  const base: Record<string, string> = {};
  if (on) {
    await schema();
    for (const [, adv] of PARTNER_SITES) {
      if (rule.hide?.some((h) => new RegExp(adv, "i").test(h))) continue;
      const { rows } = await pool.query(`SELECT url FROM cj_offers WHERE pid = $1 AND kind = 'link' AND advertiser ~* $2 AND (ends_at IS NULL OR ends_at > now()) AND seen_at > now() - interval '4 days' ORDER BY id LIMIT 1`, [rule.pid, adv]);
      if (rows[0]) base[adv] = rows[0].url;
    }
  }
  // <p class="live-coupons" data-city="Tampa"></p>: codes and offers the partners have running now; nothing when there are none
  const spot = html.match(/<p class="live-coupons" data-city="([^"<>]+)"><\/p>/);
  if (spot) {
    let box = "";
    if (on) {
      const state = sites[site]?.state || "";
      const { rows } = await pool.query(`SELECT advertiser, title, code, url, ends_at FROM cj_offers WHERE pid = $1 AND kind = 'offer' AND advertiser ~* $2 AND (starts_at IS NULL OR starts_at <= now()) AND (ends_at IS NULL OR ends_at > now()) AND seen_at > now() - interval '4 days' ORDER BY (code IS NOT NULL) DESC, ends_at ASC NULLS LAST LIMIT 20`, [rule.pid, PARTNER_SITES.map(([, adv]) => adv).join("|")]);
      box = couponBox((rows as CouponRow[]).filter((r) => fitsPlace(r.title, spot[1], state) && !rule.hide?.some((h) => r.advertiser.toLowerCase().includes(h.toLowerCase()))).slice(0, 4).map((r) => ({ ...r, url: withSid(r.url, site, "guide", "coupon") })));
    }
    html = html.split(spot[0]).join(box);
  }
  return html.replace(/<a\s+href="(https:\/\/[^"]+)"[^>]*>/gi, (m, href: string) => {
    let to: URL; try { to = new URL(href.replace(/&amp;/g, "&")); } catch { return m; }
    const adv = PARTNER_SITES.find(([re]) => re.test(to.hostname))?.[1];
    if (!adv) return m;
    if (!base[adv]) return `<a href="${href}" target="_blank" rel="nofollow noopener">`;
    const u = new URL(withSid(base[adv], site, "guide", page));
    u.searchParams.set("url", to.toString());
    return `<a href="${u.toString().replace(/&/g, "&amp;")}" target="_blank" rel="sponsored nofollow noopener" data-track="partner_offer">`;
  });
}

const GROUPS: Array<[string, RegExp]> = [
  ["Tickets and tours", /^(tours)$/], ["Hotels and stays", /^(stay)$/], ["Flights and cruises", /^(flights|cruise)$/], ["Cars, parking and transfers", /^(cars|parking|transfer|luggage)$/],
  ["Food and drink", /food|drink|restaurant|grocer|wine|gourmet/i], ["Home and garden", /home|garden|furniture|appliance|tool|pet/i], ["Health and beauty", /health|beauty|wellness|cosmetic|vitamin|vision/i],
  ["Clothing and shoes", /cloth|apparel|shoe|accessor|jewel|fashion/i], ["Tech and phones", /computer|electronic|software|phone|telecom|internet|web/i],
];
export type StateOffer = PartnerOffer & { last_ok: string | null };
/** Every code and offer live now from every approved partner of the paper, by type; codes first, then what ends soonest. */
export async function stateOffers(o: { site: string; state: string; city: string }): Promise<Array<[string, StateOffer[]]>> {
  const rule = affiliateRule(o.site, "");
  if (!rule.on || !rule.pid) return [];
  await schema();
  const { rows } = await pool.query(
    `SELECT id, advertiser, category, title, code, url, ends_at, program, coalesce(v.worked, 0)::int AS worked, coalesce(v.failed, 0)::int AS failed, v.last_ok FROM cj_offers
       LEFT JOIN (SELECT offer_id, count(*) FILTER (WHERE worked) AS worked, count(*) FILTER (WHERE NOT worked) AS failed, max(at) FILTER (WHERE worked) AS last_ok FROM cj_votes WHERE at > now() - interval '30 days' GROUP BY 1) v ON v.offer_id = id
      WHERE pid = $1 AND kind = 'offer' AND (starts_at IS NULL OR starts_at <= now()) AND (ends_at IS NULL OR ends_at > now()) AND seen_at > now() - interval '4 days'
      ORDER BY (coalesce(v.failed, 0) >= 3 AND coalesce(v.failed, 0) > coalesce(v.worked, 0)), (code IS NOT NULL) DESC, ends_at ASC NULLS LAST, id LIMIT 400`, [rule.pid]);
  const n: Record<string, number> = {}, by = new Map<string, StateOffer[]>();
  const told = new Set<string>();
  for (const r of rows as Array<StateOffer & { category: string }>) {
    // the same saving from the same store is said once; an end date over ten months away tells the reader nothing
    const pct = !r.code && r.program === "other" && r.title.match(/\d+ ?%/)?.[0].replace(" ", ""), same = pct && `${r.advertiser} ${pct}`;
    if (same && told.has(same)) continue;
    if (same) told.add(same);
    if (r.ends_at && new Date(r.ends_at).getTime() > Date.now() + 300 * 86400000) r.ends_at = null;
    if (!fitsPlace(r.title, o.city, o.state) || rule.hide?.some((h) => r.advertiser.toLowerCase().includes(h.toLowerCase())) || (n[r.advertiser] = (n[r.advertiser] || 0) + 1) > 3) continue;
    const g = GROUPS.find(([, re]) => re.test(r.program === "other" ? r.category : r.program))?.[0] || "More offers";
    by.set(g, [...(by.get(g) || []), { ...r, url: withSid(r.url, o.site, "deals", "coupon") }]);
  }
  return [...GROUPS.map(([g]) => g), "More offers"].flatMap((g) => (by.has(g) ? [[g, by.get(g)!] as [string, StateOffer[]]] : []));
}

/** The same for one address: href and rel of a partner link outside a story. */
export async function partnerLink(to: string, site: string, page: string): Promise<{ href: string; rel: string }> {
  const tag = await partnerHrefs(`<a href="${to}">`, site, page).catch(() => "");
  const paid = tag.includes('rel="sponsored') ? tag.match(/href="([^"]+)"/)?.[1] : null;
  return paid ? { href: paid.replace(/&amp;/g, "&"), rel: "sponsored nofollow noopener" } : { href: to, rel: "nofollow noopener" };
}

/** One vote per reader and offer; the reader is a one-way hash, never an address. */
/** "Which store should we ask for coupons?": fixed names only, one vote a visitor for each store. */
export const WISH = ["Walmart", "Target", "Best Buy", "The Home Depot", "Lowe's", "Macy's", "Kohl's", "Old Navy", "Nike", "Chewy", "Sephora", "Wayfair"];
let wishReady = false;
async function wishSchema() {
  if (wishReady) return;
  await pool.query(`CREATE TABLE IF NOT EXISTS coupon_wishes (site_slug VARCHAR(60) NOT NULL, store VARCHAR(40) NOT NULL, voter VARCHAR(64) NOT NULL, at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (site_slug, store, voter))`);
  wishReady = true;
}
export async function wish(site: string, store: string, voter: string) {
  await wishSchema();
  await pool.query(`INSERT INTO coupon_wishes (site_slug, store, voter) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`, [site, store, voter]);
}
export async function wishes(site: string): Promise<Record<string, number>> {
  await wishSchema();
  const { rows } = await pool.query(`SELECT store, count(*)::int AS n FROM coupon_wishes WHERE site_slug = $1 GROUP BY 1`, [site]);
  return Object.fromEntries(rows.map((r) => [r.store, r.n]));
}

export async function voteOffer(id: string, voter: string, worked: boolean) {
  await schema();
  await pool.query(`INSERT INTO cj_votes (offer_id, voter, worked) SELECT $1::text, $2::text, $3::boolean WHERE EXISTS (SELECT 1 FROM cj_offers WHERE id = $1::text) ON CONFLICT (offer_id, voter) DO UPDATE SET worked = EXCLUDED.worked, at = now()`, [id, voter, worked]);
}
