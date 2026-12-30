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
  // how they reached the form (30 days): counts only, no names or addresses
  const many = async (sql: string) => (await pool.query(sql).catch((e) => ({ rows: [{ error: String(e).slice(0, 120) }] }))).rows;
  const C = `business_claims c JOIN businesses b ON b.id = c.business_id WHERE c.created_at > now() - interval '30 days'`;
  const how = {
    kind: await many(`SELECT CASE WHEN b.source = 'owner' THEN 'new page' ELSE 'claimed a page we had' END AS k, COUNT(*)::int n, COUNT(*) FILTER (WHERE c.status = 'applied')::int live, COUNT(*) FILTER (WHERE c.status = 'rejected')::int rejected, COUNT(*) FILTER (WHERE c.status = 'pending')::int waiting FROM ${C} GROUP BY 1 ORDER BY 2 DESC`),
    heard: await many(`SELECT COALESCE(substring(c.source_info from '"heard":"([^"]+)"'), '(no answer)') AS k, COUNT(*)::int n FROM ${C} GROUP BY 1 ORDER BY 2 DESC`),
    landing: await many(`SELECT COALESCE(regexp_replace(regexp_replace(substring(c.source_info from '"landing":"([^"]+)"'), '^https?://[^/]+', ''), '[?#].*$', ''), '(unknown)') AS k, COUNT(*)::int n FROM ${C} GROUP BY 1 ORDER BY 2 DESC LIMIT 25`),
    utm: await many(`SELECT substring(c.source_info from 'utm_source=([A-Za-z0-9_.-]+)') AS k, COUNT(*)::int n FROM ${C} AND c.source_info LIKE '%utm_source=%' GROUP BY 1 ORDER BY 2 DESC LIMIT 12`),
    senders: await many(`WITH s AS (SELECT lower(c.email) e, COUNT(*)::int n FROM ${C} GROUP BY 1) SELECT CASE WHEN n = 1 THEN '1' WHEN n < 4 THEN '2-3' WHEN n < 10 THEN '4-9' ELSE '10+' END AS businesses_each, COUNT(*)::int senders, SUM(n)::int listings FROM s GROUP BY 1 ORDER BY 1`),
    sameNetwork: await many(`WITH s AS (SELECT c.ip_hash, COUNT(*)::int n, COUNT(DISTINCT c.site_slug)::int papers FROM ${C} AND c.ip_hash IS NOT NULL GROUP BY 1) SELECT COUNT(*) FILTER (WHERE n >= 4)::int networks_4plus, COALESCE(SUM(n) FILTER (WHERE n >= 4), 0)::int their_listings, COALESCE(MAX(n), 0)::int biggest FROM s`),
    emailKind: await many(`SELECT CASE WHEN b.website IS NOT NULL AND position(split_part(lower(c.email), '@', 2) in lower(b.website)) > 0 THEN 'same domain as the business website' WHEN lower(c.email) ~ '@(gmail|yahoo|hotmail|outlook|aol|icloud|proton|live|msn|comcast|att)\\.' THEN 'free mailbox' ELSE 'another company domain' END AS k, COUNT(*)::int n FROM ${C} GROUP BY 1 ORDER BY 2 DESC`),
    invited: await many(`SELECT COUNT(*)::int sent, COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM business_claims c WHERE c.business_id = i.business_id AND c.created_at > i.sent_at))::int then_claimed FROM business_invites i WHERE sent_at > now() - interval '30 days'`),
    ourArticles: await many(`SELECT COUNT(*)::int n FROM ${C} AND c.source_info ~ '/guides/'`),
  };
  return NextResponse.json({ how, totals, perSite7d: perSite, from30d: Object.entries(from).sort((a, b) => b[1] - a[1]), recent });
}
