import pool from "@/lib/db";
import { fetchSourceText } from "@/lib/pipeline/source-fetch";
import { askSituationAgain } from "@/lib/pipeline/rewriter";
import { WK, situationBox, situationProblems } from "@/lib/pipeline/situation";

let ready: Promise<unknown> | null = null;
const ensure = () => (ready ??= pool.query(
  "ALTER TABLE articles ADD COLUMN IF NOT EXISTS situation_source TEXT, ADD COLUMN IF NOT EXISTS situation_checked_at TIMESTAMPTZ, ADD COLUMN IF NOT EXISTS situation_updated_at TIMESTAMPTZ"
).catch((e) => { ready = null; throw e; }));

const sentences = (t: string) => t.split(/(?<=[.!?])\s+|\n+/).map((x) => x.replace(/\s+/g, " ").trim()).filter((x) => x.length >= 50);
const plain = (box: string) => box.replace(/<div class="wk-day">[^<]*<\/div>/, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

/**
 * Reads the source of recent "What we know so far" stories again (every 3 hours, for 3 days) and
 * renews the box, with its date, only when the source has new sentences and the new box passes
 * the fact check. The story itself, its headline and its address stay as published.
 */
export async function refreshSituations(max = 2): Promise<number> {
  await ensure();
  const { rows } = await pool.query(
    `UPDATE articles SET situation_checked_at = now() WHERE id IN (
       SELECT id FROM articles
        WHERE published_at > now() - interval '3 days' AND auto_generated AND source_url LIKE 'http%'
          AND content LIKE '%<section class="wk"%'
          AND coalesce(situation_checked_at, published_at - interval '1 day') < now() - interval '3 hours'
        ORDER BY situation_checked_at ASC NULLS FIRST LIMIT $1)
     RETURNING id, title, content, source_url, situation_source, (SELECT state FROM sites WHERE id = articles.site_id) AS state`,
    [max]
  );
  let renewed = 0;
  for (const a of rows) {
    try {
      const src = await fetchSourceText(a.source_url);
      if (!src.ok || !src.text) continue;
      // the first reading is only remembered, to compare the next one with
      const fresh = a.situation_source ? sentences(src.text).filter((x) => !a.situation_source.includes(x)) : [];
      if (!a.situation_source || fresh.length >= 2) {
        const box = fresh.length >= 2 ? situationBox(await askSituationAgain(a.title, a.state, src.text), a.state, new Date(), true) : "";
        const old = a.content.match(WK)?.[0] || "";
        if (box && old && plain(box) !== plain(old) && !situationProblems(box, src.text, [a.state]).length) {
          await pool.query("UPDATE articles SET content = replace(content, $2, $3), situation_updated_at = now() WHERE id = $1", [a.id, old, box]);
          renewed++;
        }
        await pool.query("UPDATE articles SET situation_source = $2 WHERE id = $1", [a.id, src.text.replace(/\s*\n+\s*/g, "\n")]);
      }
    } catch (e) {
      console.error(`[situation] refresh failed for article ${a.id}:`, e);
    }
  }
  return renewed;
}
