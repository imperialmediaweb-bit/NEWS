import { NextRequest, NextResponse } from "next/server";
import { getGoogleAccessToken } from "@/lib/google-auth";

/**
 * Google Analytics 4, read with the service account (Viewer on the GA account):
 * every property it can see, and per property the last N days of users,
 * sessions and page views by channel (Organic Search, Direct, Social...).
 *   GET /api/admin/ga-report?key=CRON_SECRET&days=28
 * Needs the Analytics Admin API and the Analytics Data API enabled in the
 * service account's Google Cloud project.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 300;

type Summary = { displayName: string; propertySummaries?: { property: string; displayName: string }[] };

export async function GET(req: NextRequest) {
  const key = req.nextUrl.searchParams.get("key") || req.headers.get("authorization")?.replace("Bearer ", "");
  if (!process.env.CRON_SECRET || key !== process.env.CRON_SECRET) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const privateKey = process.env.GOOGLE_SERVICE_ACCOUNT_KEY;
  if (!email || !privateKey) return NextResponse.json({ error: "No service account configured" }, { status: 500 });
  const days = Math.min(90, Math.max(1, parseInt(req.nextUrl.searchParams.get("days") || "28", 10) || 28));

  let token: string;
  try {
    token = await getGoogleAccessToken(email, privateKey, "https://www.googleapis.com/auth/analytics.readonly");
  } catch (e) {
    return NextResponse.json({ step: "token", error: String(e).slice(0, 300) }, { status: 500 });
  }
  const auth = { Authorization: `Bearer ${token}` };

  const sumRes = await fetch("https://analyticsadmin.googleapis.com/v1beta/accountSummaries?pageSize=200", { headers: auth });
  if (!sumRes.ok) return NextResponse.json({ step: "accountSummaries", status: sumRes.status, error: (await sumRes.text()).slice(0, 400) });
  const sums = ((await sumRes.json()) as { accountSummaries?: Summary[] }).accountSummaries || [];
  const props = sums.flatMap((a) => (a.propertySummaries || []).map((p) => ({ account: a.displayName, id: p.property.replace("properties/", ""), name: p.displayName })));

  // streams=1: each property's measurement IDs, to match against the sites' GA codes
  if (req.nextUrl.searchParams.get("streams") === "1") {
    const streams = [];
    for (const p of props) {
      const r = await fetch(`https://analyticsadmin.googleapis.com/v1beta/properties/${p.id}/dataStreams`, { headers: auth });
      const d = r.ok ? ((await r.json()) as { dataStreams?: { webStreamData?: { measurementId?: string; defaultUri?: string } }[] }) : {};
      streams.push({ name: p.name, id: p.id, streams: (d.dataStreams || []).map((x) => `${x.webStreamData?.measurementId} ${x.webStreamData?.defaultUri || ""}`.trim()) });
    }
    return NextResponse.json({ streams });
  }

  // landing=press-release[&site=missouri]: today's sessions that landed on such pages, minute by minute, with source and city
  const landing = req.nextUrl.searchParams.get("landing");
  if (landing) {
    const only = (req.nextUrl.searchParams.get("site") || "").toLowerCase();
    const hits = [];
    for (const p of props.filter((x) => !only || x.name.toLowerCase().includes(only))) {
      const r = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${p.id}:runReport`, {
        method: "POST", headers: { ...auth, "Content-Type": "application/json" },
        body: JSON.stringify({
          dateRanges: [{ startDate: `${days - 1}daysAgo`, endDate: "today" }],
          dimensions: [{ name: "dateHourMinute" }, { name: "sessionSource" }, { name: "sessionMedium" }, { name: "landingPage" }, { name: "city" }, { name: "deviceCategory" }],
          metrics: [{ name: "sessions" }],
          dimensionFilter: { filter: { fieldName: "landingPage", stringFilter: { matchType: "CONTAINS", value: landing } } },
          limit: 200,
        }),
      });
      if (!r.ok) { hits.push({ site: p.name, error: r.status }); continue; }
      const d = (await r.json()) as { rows?: { dimensionValues: { value: string }[] }[] };
      for (const row of d.rows || []) { const v = row.dimensionValues.map((x) => x.value); hits.push({ site: p.name, at: v[0], source: `${v[1]} / ${v[2]}`, page: v[3], city: v[4], device: v[5] }); }
    }
    return NextResponse.json({ landing, hits: hits.sort((a, b) => String(a.at || "").localeCompare(String(b.at || ""))) });
  }

  // source=meltwater: which pages visitors from that source opened, on every property, with city and date
  const src = req.nextUrl.searchParams.get("source");
  if (src) {
    const hits = [];
    for (const p of props) {
      const r = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${p.id}:runReport`, {
        method: "POST", headers: { ...auth, "Content-Type": "application/json" },
        body: JSON.stringify({
          dateRanges: [{ startDate: `${days}daysAgo`, endDate: "today" }],
          dimensions: [{ name: "date" }, { name: "sessionSource" }, { name: "landingPage" }, { name: "city" }, { name: "country" }],
          metrics: [{ name: "sessions" }],
          dimensionFilter: { filter: { fieldName: "sessionSource", stringFilter: { matchType: "CONTAINS", value: src, caseSensitive: false } } },
          limit: 100,
        }),
      });
      if (!r.ok) continue;
      const d = (await r.json()) as { rows?: { dimensionValues: { value: string }[]; metricValues: { value: string }[] }[] };
      for (const row of d.rows || []) hits.push({ site: p.name, date: row.dimensionValues[0].value, source: row.dimensionValues[1].value, page: row.dimensionValues[2].value, city: row.dimensionValues[3].value, country: row.dimensionValues[4].value, sessions: Number(row.metricValues[0].value) });
    }
    return NextResponse.json({ source: src, days, hits: hits.sort((a, b) => b.date.localeCompare(a.date)) });
  }

  // detail=1: where the "Direct" visitors come from, on the biggest properties
  if (req.nextUrl.searchParams.get("detail") === "1") {
    const only = req.nextUrl.searchParams.get("property");
    const targets = only ? props.filter((p) => p.id === only) : props.slice(0, 48);
    const detail = [];
    for (const p of targets) {
      const one = async (dimension: string) => {
        const r = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${p.id}:runReport`, {
          method: "POST",
          headers: { ...auth, "Content-Type": "application/json" },
          body: JSON.stringify({
            dateRanges: [{ startDate: `${days}daysAgo`, endDate: "today" }],
            dimensions: [{ name: dimension }],
            metrics: [{ name: "totalUsers" }, { name: "engagedSessions" }, { name: "userEngagementDuration" }],
            dimensionFilter: { filter: { fieldName: "sessionDefaultChannelGroup", stringFilter: { value: "Direct" } } },
            orderBys: [{ metric: { metricName: "totalUsers" }, desc: true }],
            limit: 6,
          }),
        });
        if (!r.ok) return `${r.status}`;
        const d = (await r.json()) as { rows?: { dimensionValues: { value: string }[]; metricValues: { value: string }[] }[] };
        return (d.rows || []).map((row) => {
          const [u, eng, secs] = row.metricValues.map((m) => Number(m.value) || 0);
          return { [row.dimensionValues[0].value]: { users: u, engagedPct: u ? Math.round((eng / u) * 100) : 0, secPerUser: u ? Math.round(secs / u) : 0 } };
        });
      };
      detail.push({
        name: p.name,
        country: await one("country"),
        city: await one("city"),
        browser: await one("browser"),
        device: await one("deviceCategory"),
        landing: await one("landingPage"),
        hour: await one("hour"),
      });
      if (!only && detail.length >= 6) break;
    }
    return NextResponse.json({ days, detail });
  }

  const out = [];
  for (const p of props) {
    const r = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${p.id}:runReport`, {
      method: "POST",
      headers: { ...auth, "Content-Type": "application/json" },
      body: JSON.stringify({
        dateRanges: [{ startDate: `${days}daysAgo`, endDate: "today" }],
        dimensions: [{ name: "sessionDefaultChannelGroup" }],
        metrics: [{ name: "totalUsers" }, { name: "sessions" }, { name: "screenPageViews" }],
      }),
    });
    if (!r.ok) {
      out.push({ ...p, error: `${r.status}: ${(await r.text()).slice(0, 200)}` });
      continue;
    }
    const data = (await r.json()) as { rows?: { dimensionValues: { value: string }[]; metricValues: { value: string }[] }[] };
    const channels: Record<string, { users: number; sessions: number; views: number }> = {};
    let users = 0, sessions = 0, views = 0;
    for (const row of data.rows || []) {
      const [u, s, v] = row.metricValues.map((m) => Number(m.value) || 0);
      channels[row.dimensionValues[0].value] = { users: u, sessions: s, views: v };
      users += u; sessions += s; views += v;
    }
    out.push({ ...p, users, sessions, views, channels });
  }
  return NextResponse.json({ days, properties: props.length, report: out });
}
