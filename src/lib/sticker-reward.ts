import pool from "@/lib/db";
import { sites } from "@/config/sites";

/**
 * "Show us and get a free article": an owner who puts our sticker on a window or a vehicle
 * (photo) or our badge on their website (checked on the page) earns one free article in their
 * state's paper, once per business. The photo is checked by a vision model, the badge by
 * reading their page for a link to their listing. Nothing waits for a person.
 */
let ready: Promise<unknown> | null = null;
export function rewardSchema() {
  ready ??= pool.query(`CREATE TABLE IF NOT EXISTS sticker_rewards (
      id SERIAL PRIMARY KEY, business_id INT NOT NULL, kind VARCHAR(10) NOT NULL, proof TEXT, status VARCHAR(12) NOT NULL DEFAULT 'pending',
      reason TEXT, used_order INT, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
    CREATE UNIQUE INDEX IF NOT EXISTS sticker_rewards_one ON sticker_rewards (business_id) WHERE status = 'approved';`).catch(() => { ready = null; });
  return ready;
}

export async function rewardOf(businessId: number) {
  await rewardSchema();
  const { rows } = await pool.query<{ id: number; status: string; reason: string | null; used_order: number | null; kind: string }>(
    `SELECT id, status, reason, used_order, kind FROM sticker_rewards WHERE business_id = $1 ORDER BY (status = 'approved') DESC, id DESC LIMIT 1`, [businessId]);
  return rows[0] || null;
}

const hostOf = (u?: string | null) => { try { return new URL(String(u)).hostname.replace(/^www\./, "").toLowerCase(); } catch { return ""; } };
const publicHost = (h: string) => h.includes(".") && !/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.|\[)/.test(h) && !/^\d+(\.\d+){3}$/.test(h);

/** The badge: a page on the business's own website links to its listing on our paper. */
export async function checkBadge(b: { id: number; slug: string; site_slug: string; website: string | null }, pageUrl: string): Promise<{ ok: boolean; reason: string }> {
  const site = sites[b.site_slug];
  let u: URL;
  try { u = new URL(pageUrl); } catch { return { ok: false, reason: "That address doesn't look right." }; }
  if (!/^https?:$/.test(u.protocol) || !publicHost(u.hostname)) return { ok: false, reason: "That address doesn't look right." };
  const own = hostOf(b.website);
  if (own && hostOf(u.href) !== own) return { ok: false, reason: `The page must be on your own website (${own}).` };
  const r = await fetch(u.href, { signal: AbortSignal.timeout(12000), redirect: "follow", headers: { "user-agent": "Mozilla/5.0 (compatible; ExpressDirectory/1.0)" } }).catch(() => null);
  if (!r?.ok) return { ok: false, reason: "We couldn't open that page. Is it public?" };
  const html = (await r.text().catch(() => "")).slice(0, 800000).toLowerCase();
  const link = `${site?.domain}/directory/listing/${b.slug}`.toLowerCase();
  if (!html.includes(link)) return { ok: false, reason: "We didn't find the badge on that page yet. Paste the code exactly as given, publish the page, then try again." };
  return { ok: true, reason: "badge found" };
}

/** The photo: a vision model looks for our sticker (paper name or QR) on a window, door, shop or vehicle. */
export async function checkPhoto(photoUrl: string, paperName: string): Promise<{ ok: boolean; reason: string } | null> {
  if (!process.env.GROQ_API_KEY) return null;
  const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST", signal: AbortSignal.timeout(30000),
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
    body: JSON.stringify({
      model: process.env.VISION_MODEL || "meta-llama/llama-4-scout-17b-16e-instruct", temperature: 0, max_tokens: 200, response_format: { type: "json_object" },
      messages: [{ role: "user", content: [
        { type: "text", text: `Is this a real photo of a printed sticker or sign that says "Find us on ${paperName}" (or shows "${paperName}" with a QR code), put up on a shop window, a door, a wall or a vehicle? A screenshot or a picture of a computer screen does not count. Answer only JSON: {"ok": true|false, "reason": "short"}` },
        { type: "image_url", image_url: { url: photoUrl } },
      ] }],
    }),
  }).catch(() => null);
  if (!r?.ok) return null;
  const j = (await r.json().catch(() => null)) as { choices?: Array<{ message?: { content?: string } }> } | null;
  try { const v = JSON.parse(j?.choices?.[0]?.message?.content || "{}"); return typeof v.ok === "boolean" ? { ok: v.ok, reason: String(v.reason || "").slice(0, 200) } : null; } catch { return null; }
}
