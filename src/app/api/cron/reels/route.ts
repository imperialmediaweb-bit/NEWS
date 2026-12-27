import { NextRequest, NextResponse } from "next/server";
import { reelsTick } from "@/lib/reels";

/** GET /api/cron/reels?key=CRON_SECRET: makes or posts at most one video (see lib/reels). */
export const dynamic = "force-dynamic";
export const maxDuration = 600;

export async function GET(req: NextRequest) {
  if (!process.env.CRON_SECRET || req.nextUrl.searchParams.get("key") !== process.env.CRON_SECRET) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try { const r = await reelsTick(); console.log("[reels]", JSON.stringify(r).slice(0, 400)); return NextResponse.json(r); }
  catch (e) { console.error("[reels]", e); return NextResponse.json({ error: String(e).slice(0, 300) }, { status: 500 }); }
}
