import { createHash } from "crypto";
import pool from "@/lib/db";

/**
 * Clicks readers make on our partners' links (CJ), per day, paper, store and page.
 * One count per person, link and day; no address is kept, only a one-way code that is deleted after two days.
 * The link itself is never changed or sent through us.
 */
let ready: Promise<unknown> | null = null;
const schema = () => (ready ??= pool.query(`CREATE TABLE IF NOT EXISTS partner_clicks (
  day DATE NOT NULL, site_slug VARCHAR(60) NOT NULL, store VARCHAR(200) NOT NULL, spot VARCHAR(64) NOT NULL, path VARCHAR(200) NOT NULL, n INT NOT NULL DEFAULT 0, PRIMARY KEY (day, site_slug, store, spot, path));
  CREATE TABLE IF NOT EXISTS partner_click_seen (k VARCHAR(40) PRIMARY KEY, day DATE NOT NULL)`).catch((e) => { ready = null; throw e; }));

export async function countClick(o: { site: string; pid: string; link: string; spot: string; path: string; who: string }): Promise<boolean> {
  // only links CJ gave this paper count; the id is all digits, so the pattern holds nothing else of the caller's
  const { rows } = await pool.query(`SELECT advertiser FROM cj_offers WHERE pid = $1 AND url ~ $2 LIMIT 1`, [o.pid, `/click-${o.pid}-${o.link}([^0-9]|$)`]);
  if (!rows[0]) return false;
  await schema();
  const k = createHash("sha256").update(`${o.who}|${o.site}|${o.link}|${new Date().toISOString().slice(0, 10)}`).digest("hex").slice(0, 40);
  const fresh = await pool.query(`INSERT INTO partner_click_seen (k, day) VALUES ($1, current_date) ON CONFLICT DO NOTHING RETURNING k`, [k]);
  if (fresh.rows[0]) await pool.query(
    `INSERT INTO partner_clicks (day, site_slug, store, spot, path, n) VALUES (current_date, $1, $2, $3, $4, 1) ON CONFLICT (day, site_slug, store, spot, path) DO UPDATE SET n = partner_clicks.n + 1`,
    [o.site, String(rows[0].advertiser).trim(), o.spot, o.path]);
  if (Math.random() < 0.05) await pool.query(`DELETE FROM partner_click_seen WHERE day < current_date - 2`).catch(() => null);
  return true;
}

export async function clickReport(days: number) {
  await schema();
  const { rows } = await pool.query(`SELECT to_char(day, 'YYYY-MM-DD') AS day, site_slug AS site, store, spot, path, n FROM partner_clicks WHERE day > current_date - $1::int ORDER BY day DESC, n DESC LIMIT 1000`, [days]);
  return { total: rows.reduce((s, r) => s + r.n, 0), rows };
}

type Commission = { postingDate: string; advertiserName: string; websiteName: string; shopperId: string | null; actionStatus: string; saleAmountUsd: string; pubCommissionAmountUsd: string };

/**
 * What CJ paid or will pay us, newest first. A cancelled order comes as a second record with a minus, so the sum is right.
 * https://docs.cj.com/docs/pub-commissiondetail-api (31 days a question at most)
 */
export async function commissions(days: number, cid: string) {
  const token = process.env.CJ_TOKEN?.trim();
  if (!token) return { ok: false as const, error: "CJ_TOKEN is not set on this service" };
  const all: Commission[] = [], DAY = 864e5, now = Date.now();
  for (let back = 0; back < days; back += 30) {
    const before = new Date(now - back * DAY).toISOString().slice(0, 19) + "Z", since = new Date(now - Math.min(days, back + 30) * DAY).toISOString().slice(0, 19) + "Z";
    for (let cursor = "", page = 0; page < 10; page++) {
      const args = [cid && `forPublishers: ["${cid}"]`, `sincePostingDate: "${since}"`, `beforePostingDate: "${before}"`, cursor && `sinceCommissionId: "${cursor}"`].filter(Boolean).join(", ");
      const res = await fetch("https://commissions.api.cj.com/query", {
        method: "POST", headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(25000),
        body: `{ publisherCommissions(${args}) { count payloadComplete maxCommissionId records { postingDate advertiserName websiteName shopperId actionStatus saleAmountUsd pubCommissionAmountUsd } } }`,
      });
      const text = await res.text();
      let d: { data?: { publisherCommissions?: { payloadComplete: boolean; maxCommissionId: string | null; records: Commission[] } } } = {};
      try { d = JSON.parse(text); } catch { /* shown below */ }
      const got = d.data?.publisherCommissions;
      if (!res.ok || !got) return { ok: false as const, error: `CJ ${res.status}: ${text.slice(0, 300)}` };
      all.push(...got.records);
      if (got.payloadComplete || !got.maxCommissionId || got.maxCommissionId === cursor) break;
      cursor = got.maxCommissionId;
    }
  }
  const sum = (k: "saleAmountUsd" | "pubCommissionAmountUsd") => Math.round(all.reduce((s, r) => s + Number(r[k] || 0), 0) * 100) / 100;
  return { ok: true as const, orders: all.length, salesUsd: sum("saleAmountUsd"), commissionUsd: sum("pubCommissionAmountUsd"), rows: all.sort((a, b) => b.postingDate.localeCompare(a.postingDate)).slice(0, 200) };
}
