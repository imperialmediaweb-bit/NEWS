import { gnewsSearchUrl, googlePaused, skippableHost } from "@/lib/pipeline/google-news";
import { parseFeed } from "@/lib/pipeline/rss-parser";
import { fetchSourceText } from "@/lib/pipeline/source-fetch";

/**
 * A second outlet's report of the same story, so an article is built from two
 * sources instead of one rewritten piece (Google's "scaled content" concern).
 * Google News search on the headline's key words, a different publisher, a
 * title that shares most of its key words, and real article text behind it.
 * Returns null when there is none; the story is then published as a single-source brief.
 */
const STOP = new Set("the a an and or of to in on at for with by from as is are was were be been after before over into about new says say said will its it this that their his her they we you who what when where why how than more most up out off amid".split(" "));
const words = (t: string) => t.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w));
const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };

export type SecondSource = { text: string; publisher: string; url: string };

export async function findSecondSource(title: string, firstUrl: string, firstPublisher: string): Promise<SecondSource | null> {
  if (process.env.SECOND_SOURCE === "0" || googlePaused()) return null;
  const key = words(title);
  if (key.length < 3) return null;
  const firstHost = hostOf(firstUrl), firstName = firstPublisher.toLowerCase();
  const items = await parseFeed(gnewsSearchUrl(key.slice(0, 8).join(" "), "3d")).catch(() => []);
  const want = new Set(key);
  const candidates = items
    .map((it) => {
      const t = words(it.title.replace(/\s+-\s+[^-]+$/, ""));
      const shared = t.filter((w) => want.has(w)).length;
      return { it, score: shared / Math.max(4, Math.min(want.size, t.length || 1)) };
    })
    .filter(({ it, score }) => score >= 0.5 && (!it.source || it.source.toLowerCase() !== firstName))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  for (const { it } of candidates) {
    const got = await fetchSourceText(it.link).catch(() => null);
    if (!got?.ok || !got.text) continue;
    const url = got.finalUrl || it.link, host = hostOf(url);
    if (!host || host === firstHost || skippableHost(url)) continue;
    if (got.text.length < 500) continue;
    return { text: got.text.slice(0, 9000), publisher: got.publisher || it.source || host, url };
  }
  return null;
}
