import { NextRequest, NextResponse } from "next/server";
import { importCj } from "@/lib/cj";

/** Read the CJ offers now and say what came in, per advertiser. The pipeline does it every 6 hours by itself. */
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: NextRequest) {
  const key = req.nextUrl.searchParams.get("key") || req.headers.get("authorization")?.replace("Bearer ", "");
  if (!process.env.CRON_SECRET || key !== process.env.CRON_SECRET) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await importCj().catch((e) => ({ ok: false, error: String(e).slice(0, 300) })));
}
