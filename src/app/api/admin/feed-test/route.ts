import { NextRequest, NextResponse } from "next/server";
import { STATE_FEEDS } from "@/config/state-feeds";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Test, from the server itself, how a state's news sources answer. Reads only; nothing is saved.
 *
 *   GET /api/admin/feed-test?key=CRON_SECRET&state=Connecticut
 *
 * Each source is tried three ways: as the pipeline asks today (browser name), under an honest
 * feed-reader name, and through a Google News search limited to that publisher.
 */
const BROWSER = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
const READER = "Mozilla/5.0 (compatible; ExpressNewsReader/1.0; +https://media-chief.com)";

async function tryFeed(url: string, ua: string, accept: string): Promise<string> {
  try {
    const r = await fetch(url, { headers: { "User-Agent": ua, Accept: accept, "Accept-Language": "en-US,en;q=0.9" }, signal: AbortSignal.timeout(12000), cache: "no-store" });
    if (!r.ok) return String(r.status);
    const n = ((await r.text()).match(/<item[\s>]|<entry[\s>]/g) || []).length;
    return `200:${n}`;
  } catch (e) {
    return `ERR ${String(e).slice(0, 40)}`;
  }
}

export async function GET(req: NextRequest) {
  const key = req.headers.get("authorization")?.replace("Bearer ", "") || req.nextUrl.searchParams.get("key");
  if (!process.env.CRON_SECRET || key !== process.env.CRON_SECRET) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const state = req.nextUrl.searchParams.get("state") || "";
  const feeds = STATE_FEEDS[state];
  if (!feeds) return NextResponse.json({ error: "Unknown state" }, { status: 400 });
  const seen = new Set<string>();
  const out = [];
  for (const f of feeds) {
    const url = f.url.replace(/&amp;/g, "&");
    const host = url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0];
    const google = seen.has(host) ? "" : `https://news.google.com/rss/search?q=${encodeURIComponent(`site:${host} when:2d`)}&hl=en-US&gl=US&ceid=US:en`;
    seen.add(host);
    const [browser, reader, fixed, viaGoogle] = await Promise.all([
      tryFeed(f.url, BROWSER, "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"),
      tryFeed(url, READER, "application/rss+xml, application/atom+xml, application/xml;q=0.9, */*;q=0.5"),
      url === f.url ? Promise.resolve("") : tryFeed(url, BROWSER, "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"),
      google ? tryFeed(google, BROWSER, "application/xml,*/*") : Promise.resolve(""),
    ]);
    out.push({ url: f.url, browser, reader, fixed, viaGoogle });
  }
  return NextResponse.json({ state, sources: out });
}
