import pool from "@/lib/db";
import { llmJson } from "@/lib/llm-json";
import { catBySlug } from "@/lib/directory-categories";
import { sites } from "@/config/sites";

/**
 * Gradual indexing of imported listings. Only complete ones (phone, website,
 * hours) qualify; each gets a short factual summary written from its own data
 * (stored apart from the owner's description, so it never changes the score)
 * and is then let into Google. At most PER_SITE per paper and a small batch
 * per run, so the network grows slowly and Search Console can be watched.
 */
const PER_SITE = Number(process.env.INDEX_LISTINGS_PER_SITE || 1000);
const PER_RUN = Number(process.env.INDEX_LISTINGS_PER_RUN || 20);

let ready: Promise<unknown> | null = null;
export function indexSchema() {
  ready ??= pool.query(`
    ALTER TABLE businesses ADD COLUMN IF NOT EXISTS auto_summary TEXT;
    ALTER TABLE businesses ADD COLUMN IF NOT EXISTS index_ok BOOLEAN NOT NULL DEFAULT FALSE;
    CREATE INDEX IF NOT EXISTS idx_biz_index_ok ON businesses(site_slug) WHERE index_ok;
  `).catch(() => { ready = null; });
  return ready;
}

type Row = { id: number; name: string; category: string; city: string; site_slug: string; address: string | null; hours: string | null; website: string | null };

export async function indexListingsTick(): Promise<number> {
  if (PER_RUN <= 0) return 0;
  await indexSchema();
  // the paper that has the fewest indexed listings goes first
  const { rows: pick } = await pool.query(`
    SELECT s.slug FROM unnest($1::text[]) AS s(slug)
     ORDER BY (SELECT COUNT(*) FROM businesses b WHERE b.site_slug = s.slug AND b.index_ok) ASC LIMIT 1`, [Object.keys(sites)]);
  const site = pick[0]?.slug;
  if (!site) return 0;
  const { rows: done } = await pool.query(`SELECT COUNT(*)::int n FROM businesses WHERE site_slug = $1 AND index_ok`, [site]);
  if ((done[0]?.n || 0) >= PER_SITE) return 0;
  const { rows } = await pool.query<Row>(`
    SELECT id, name, category, city, site_slug, address, hours, website FROM businesses
     WHERE site_slug = $1 AND status = 'active' AND NOT index_ok AND NOT claimed AND description IS NULL
       AND phone IS NOT NULL AND website IS NOT NULL AND hours IS NOT NULL AND auto_summary IS NULL
     ORDER BY random() LIMIT $2`, [site, Math.min(PER_RUN, PER_SITE - (done[0]?.n || 0))]);
  if (!rows.length) return 0;
  const state = sites[site]?.state || "";
  let n = 0;
  for (let i = 0; i < rows.length; i += 20) {
    const chunk = rows.slice(i, i + 20);
    const list = chunk.map((b) => ({ id: b.id, name: b.name, type: catBySlug(b.category)?.one || "business", city: b.city, address: b.address, hours: (b.hours || "").slice(0, 120), website: (b.website || "").replace(/^https?:\/\/(www\.)?/, "").split("/")[0] }));
    const out = await llmJson<{ items?: { id: number; summary: string }[] }>(`Write a short factual summary for each local business listing in ${state}, for a newspaper's business directory.
DATA: ${JSON.stringify(list)}
RULES: 2 sentences, 25-45 words each summary. Use ONLY the data given (name, type, city, address, hours, website). Say what kind of business it is, where it is, and when it is open in plain words. No opinions, no "best", "top", "trusted", "family-owned", no services, prices, history or quality claims that are not in the data. American English.
Return JSON: {"items": [{"id": <id>, "summary": "..."}]}`, 2500).catch(() => null);
    for (const it of out?.items || []) {
      const b = chunk.find((x) => x.id === Number(it.id));
      const text = String(it.summary || "").trim();
      if (!b || text.length < 60 || text.length > 500 || /\b(best|top-rated|#1|trusted|leading|premier)\b/i.test(text)) continue;
      await pool.query(`UPDATE businesses SET auto_summary = $2, index_ok = TRUE WHERE id = $1`, [b.id, text]);
      n++;
    }
  }
  return n;
}
