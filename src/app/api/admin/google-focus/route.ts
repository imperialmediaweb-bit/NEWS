import { NextRequest, NextResponse } from "next/server";
import { GOOGLE_FOCUS, GOOGLE_TIDY, focusReport, hidesOld, picksOf, refreshFocus } from "@/lib/google-focus";
import { getGscToken, inspectUrl } from "@/lib/gsc";
import { sites } from "@/config/sites";

/**
 * The Google test (src/lib/google-focus.ts), Bearer CRON_SECRET.
 *   GET                         -> per paper: old stories hidden from Google, protected, chosen
 *   GET ?site=…&inspect=20[&from=0] -> ask Google about that many chosen stories, from the best down
 *   POST ?site=…                -> choose again now (the daily sitemap job does it too)
 */
export const dynamic = "force-dynamic";
export const maxDuration = 120;
const allowed = (req: NextRequest) => !!process.env.CRON_SECRET && req.headers.get("authorization") === `Bearer ${process.env.CRON_SECRET}`;

export async function GET(req: NextRequest) {
  if (!allowed(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const slug = req.nextUrl.searchParams.get("site") || "";
  if (slug && !hidesOld(slug)) return NextResponse.json({ error: "Not in the test" }, { status: 400 });
  const n = Math.min(40, Number(req.nextUrl.searchParams.get("inspect")) || 0);
  if (slug && n) {
    const from = Math.max(0, Number(req.nextUrl.searchParams.get("from")) || 0);
    const token = await getGscToken(), domain = sites[slug].domain;
    const urls = (await picksOf(slug)).slice(from, from + n).map((p) => `https://${domain}${p.path}`);
    const states: Record<string, number> = {};
    const out: { url: string; state: string }[] = [];
    for (let i = 0; i < urls.length; i += 5) {
      await Promise.all(urls.slice(i, i + 5).map(async (url) => {
        const r = await inspectUrl(token, `sc-domain:${domain}`, url);
        const state = String(r.coverageState || r.error || "no answer");
        states[state] = (states[state] || 0) + 1;
        out.push({ url, state });
      }));
    }
    return NextResponse.json({ site: slug, checked: urls.length, states, urls: out });
  }
  const reports = [];
  for (const s of slug ? [slug] : [...Array.from(GOOGLE_FOCUS), ...Array.from(GOOGLE_TIDY)]) reports.push(await focusReport(s));
  return NextResponse.json({ reports });
}

export async function POST(req: NextRequest) {
  if (!allowed(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const slug = req.nextUrl.searchParams.get("site") || "";
  if (!hidesOld(slug)) return NextResponse.json({ error: "Not in the test" }, { status: 400 });
  return NextResponse.json({ site: slug, ...(await refreshFocus(slug)) });
}
