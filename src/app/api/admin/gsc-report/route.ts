import { NextRequest, NextResponse } from "next/server";
import { sites } from "@/config/sites";
import { getGscToken, listProperties } from "@/lib/gsc";

/**
 * Google search for every paper: clicks and impressions for the last 7 days against the 7 before
 * (Search Console data lags ~2 days), the top queries and pages, and each sitemap's submitted count.
 *   GET ?days=7[&site=domain]  Bearer CRON_SECRET
 */
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const day = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);

export async function GET(req: NextRequest) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const days = Math.min(Number(req.nextUrl.searchParams.get("days") || 7), 28);
  const only = req.nextUrl.searchParams.get("site");
  const token = await getGscToken();
  const props = await listProperties(token);
  const H = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const q = async (siteUrl: string, body: object) => {
    const r = await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`, { method: "POST", headers: H, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) }).catch(() => null);
    return r?.ok ? ((await r.json()) as { rows?: Array<{ keys?: string[]; clicks: number; impressions: number; position: number }> }).rows || [] : [];
  };
  const end = day(2), start = day(2 + days - 1), pEnd = day(2 + days), pStart = day(2 + 2 * days - 1);
  const out = [];
  let tot = { clicks: 0, impressions: 0, prevClicks: 0, prevImpressions: 0 };
  const queries = new Map<string, number>();
  for (const s of Object.values(sites)) {
    if (only && s.domain !== only) continue;
    const p = (props.get(s.domain) || [])[0];
    if (!p) { out.push({ site: s.domain, property: "missing" }); continue; }
    const [cur, prev, qs, pages] = await Promise.all([
      q(p.siteUrl, { startDate: start, endDate: end }),
      q(p.siteUrl, { startDate: pStart, endDate: pEnd }),
      q(p.siteUrl, { startDate: start, endDate: end, dimensions: ["query"], rowLimit: 5 }),
      q(p.siteUrl, { startDate: start, endDate: end, dimensions: ["page"], rowLimit: 3 }),
    ]);
    const sm = await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(p.siteUrl)}/sitemaps`, { headers: H, signal: AbortSignal.timeout(15000) })
      .then((r) => (r.ok ? r.json() : {})).catch(() => ({})) as { sitemap?: Array<{ path: string; lastDownloaded?: string; errors?: string; contents?: Array<{ type: string; submitted?: string; indexed?: string }> }> };
    const c = cur[0] || { clicks: 0, impressions: 0, position: 0 }, pr = prev[0] || { clicks: 0, impressions: 0 };
    tot = { clicks: tot.clicks + c.clicks, impressions: tot.impressions + c.impressions, prevClicks: tot.prevClicks + pr.clicks, prevImpressions: tot.prevImpressions + pr.impressions };
    for (const r of qs) queries.set(r.keys![0], (queries.get(r.keys![0]) || 0) + r.impressions);
    out.push({
      site: s.domain, clicks: c.clicks, impressions: c.impressions, position: Math.round((c.position || 0) * 10) / 10, prevClicks: pr.clicks, prevImpressions: pr.impressions,
      topQueries: qs.map((r) => `${r.keys![0]} (${r.impressions}/${r.clicks})`), topPages: pages.map((r) => `${r.keys![0].replace(/^https?:\/\/[^/]+/, "")} (${r.clicks})`),
      sitemaps: (sm.sitemap || []).map((x) => ({ path: x.path.replace(/^https?:\/\/[^/]+/, ""), read: x.lastDownloaded?.slice(0, 10), errors: x.errors, submitted: x.contents?.reduce((n, k) => n + Number(k.submitted || 0), 0) })),
    });
  }
  return NextResponse.json({
    range: { start, end, prevStart: pStart, prevEnd: pEnd }, total: tot,
    topQueries: Array.from(queries).sort((a, b) => b[1] - a[1]).slice(0, 25),
    sites: out,
  });
}
