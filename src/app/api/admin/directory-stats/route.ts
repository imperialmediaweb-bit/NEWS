import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";

/** How the business guide grows: listings added by owners and claims, last 1/7/30 days, per paper. Bearer CRON_SECRET. */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const one = async (sql: string) => (await pool.query(sql)).rows[0];
  const totals = await one(`SELECT COUNT(*)::int all_listings,
      COUNT(*) FILTER (WHERE source = 'owner')::int added_by_owners,
      COUNT(*) FILTER (WHERE claimed)::int claimed,
      COUNT(*) FILTER (WHERE source = 'owner' AND created_at > now() - interval '1 day')::int added_1d,
      COUNT(*) FILTER (WHERE source = 'owner' AND created_at > now() - interval '7 days')::int added_7d,
      COUNT(*) FILTER (WHERE source = 'owner' AND created_at > now() - interval '30 days')::int added_30d
    FROM businesses WHERE status <> 'hidden'`);
  const { rows: perSite } = await pool.query(`SELECT site_slug, COUNT(*)::int n FROM businesses WHERE source = 'owner' AND created_at > now() - interval '7 days' GROUP BY 1 ORDER BY 2 DESC LIMIT 15`);
  const { rows: recent } = await pool.query(`SELECT name, city, site_slug, category, created_at FROM businesses WHERE source = 'owner' ORDER BY created_at DESC LIMIT 15`);
  // where owners came from when they signed up (the first page and referrer saved with each claim)
  const { rows: claims } = await pool.query(`SELECT source_info FROM business_claims WHERE created_at > now() - interval '30 days'`).catch(() => ({ rows: [] as { source_info: string | null }[] }));
  const from: Record<string, number> = {};
  for (const c of claims) {
    let ref = "", page = "";
    try { const j = JSON.parse(c.source_info || "{}"); ref = String(j.ref || ""); page = String(j.page || ""); } catch { ref = String(c.source_info || ""); }
    const host = (() => { try { return new URL(ref).hostname.replace(/^www\./, ""); } catch { return ""; } })();
    const utm = /utm_source=([^&]+)/.exec(page)?.[1] || "";
    const k = /chatgpt|openai/.test(host + utm) ? "ChatGPT" : /perplexity/.test(host + utm) ? "Perplexity" : /claude|anthropic/.test(host + utm) ? "Claude"
      : /gemini|bard/.test(host + utm) ? "Gemini" : /copilot/.test(host + utm) ? "Copilot" : /google/.test(host) ? "Google" : /bing/.test(host) ? "Bing"
      : /facebook|instagram|linkedin|x\.com|t\.co/.test(host) ? "Social" : /express|expres|media-chief/.test(host) ? "Our own pages (links, emails)"
      : host ? `Other: ${host}` : "Direct (typed, bookmarks, emails)";
    from[k] = (from[k] || 0) + 1;
  }
  return NextResponse.json({ totals, perSite7d: perSite, from30d: Object.entries(from).sort((a, b) => b[1] - a[1]), recent });
}
