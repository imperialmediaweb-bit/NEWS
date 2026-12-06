import { NextRequest, NextResponse } from "next/server";
import { sites } from "@/config/sites";
import { getZoneMap, setupContactInbox } from "@/lib/cloudflare";

/**
 * Send contact@{domain} through the contact Email Worker (forward to the inbox + automatic answers).
 *   GET ?apply=1[&only=domain]   turn it on      GET ?revert=1[&only=domain]   back to a plain forward
 * Bearer CRON_SECRET.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: NextRequest) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const p = req.nextUrl.searchParams;
  const revert = p.get("revert") === "1";
  if (p.get("apply") !== "1" && !revert) return NextResponse.json({ hint: "add apply=1 (or revert=1), optionally only=domain" });
  const endpoint = `https://${req.headers.get("host")}/api/pipeline/contact-inbox`;
  const to = process.env.CONTACT_FORWARD_TO || "ainewss2023@gmail.com";
  const zones = await getZoneMap();
  const deployed = new Set<string>();
  const out: Record<string, unknown> = {};
  for (const s of Object.values(sites)) {
    if (p.get("only") && s.domain !== p.get("only")) continue;
    const id = zones.get(s.domain);
    out[s.domain] = id ? await setupContactInbox(id, s.domain, endpoint, process.env.CRON_SECRET, to, deployed, revert) : "no zone";
  }
  return NextResponse.json({ endpoint, to, zones: out });
}
