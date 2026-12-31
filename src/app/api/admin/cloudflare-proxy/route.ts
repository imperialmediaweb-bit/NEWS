import { NextRequest, NextResponse } from "next/server";
import { sites } from "@/config/sites";
import { getZoneMap, proxyZoneRecords, zoneState } from "@/lib/cloudflare";

/** Which papers' web records are not proxied by Cloudflare (?only=domain), and with apply=1 proxy them.
 *  ?state=1&only=domain shows whether the zone is paused; &resume=1 switches it back on. Bearer CRON_SECRET. */
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: NextRequest) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const p = req.nextUrl.searchParams;
  const zones = await getZoneMap();
  const out: Record<string, unknown> = {};
  for (const s of Object.values(sites)) {
    if (p.get("only") && !p.get("only")!.split(",").includes(s.domain)) continue;
    const id = zones.get(s.domain);
    if (id && p.get("state") === "1") {
      out[s.domain] = await zoneState(id, s.domain, p.get("resume") === "1" && !!p.get("only"));
      continue;
    }
    out[s.domain] = id ? await proxyZoneRecords(id, s.domain, p.get("apply") === "1") : "no zone in the account";
  }
  return NextResponse.json(out);
}
