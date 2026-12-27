import { NextRequest, NextResponse } from "next/server";
import { getZoneMap, purgeUrls, hasCloudflareCredentials } from "@/lib/cloudflare";

/**
 * Drop chosen pages from the Cloudflare cache, nothing else (purge-all empties every paper).
 *   POST /api/admin/purge-urls  (Bearer CRON_SECRET)  { "urls": ["https://…", …] }  at most 600
 */
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(req: NextRequest) {
  const key = req.headers.get("authorization")?.replace("Bearer ", "");
  if (!process.env.CRON_SECRET || key !== process.env.CRON_SECRET) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasCloudflareCredentials()) return NextResponse.json({ error: "Cloudflare credentials not set" }, { status: 500 });
  const body = (await req.json().catch(() => null)) as { urls?: unknown } | null;
  const urls = Array.isArray(body?.urls) ? body.urls.filter((u): u is string => typeof u === "string" && /^https:\/\/[^/]+\//.test(u)).slice(0, 600) : [];
  if (!urls.length) return NextResponse.json({ error: "urls missing" }, { status: 400 });

  const byDomain = new Map<string, string[]>();
  for (const u of urls) {
    const d = new URL(u).hostname.toLowerCase().replace(/^www\./, "");
    byDomain.set(d, [...(byDomain.get(d) || []), u]);
  }
  const zones = await getZoneMap();
  let purged = 0;
  const failed: Array<{ domain: string; error?: string }> = [];
  for (const [domain, list] of Array.from(byDomain)) {
    const zone = zones.get(domain);
    if (!zone) { failed.push({ domain, error: "zone not found" }); continue; }
    for (let i = 0; i < list.length; i += 30) {
      const r = await purgeUrls(zone, list.slice(i, i + 30));
      if (r.ok) purged += Math.min(30, list.length - i); else failed.push({ domain, error: r.error });
    }
  }
  return NextResponse.json({ purged, failed });
}
