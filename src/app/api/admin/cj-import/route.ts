import { NextRequest, NextResponse } from "next/server";
import { checkPids, importCj, lookPid } from "@/lib/cj";

/** Read the CJ offers now and say what came in, per advertiser. The pipeline does it every 6 hours by itself. */
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: NextRequest) {
  const key = req.nextUrl.searchParams.get("key") || req.headers.get("authorization")?.replace("Bearer ", "");
  if (!process.env.CRON_SECRET || key !== process.env.CRON_SECRET) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  // ?check=0 : what CJ would give 20 papers that are not on yet, starting there; nothing is saved
  const check = req.nextUrl.searchParams.get("check");
  if (check !== null) return NextResponse.json(await checkPids(Math.max(0, Number(check) || 0), 20).catch((e) => ({ ok: false, error: String(e).slice(0, 300) })));
  // ?look=name : the links CJ sends Florida for one advertiser (empty = all); nothing is saved
  const look = req.nextUrl.searchParams.get("look");
  if (look !== null) return NextResponse.json(await lookPid("101969741", look).catch((e) => ({ ok: false, error: String(e).slice(0, 300) })));
  return NextResponse.json(await importCj().catch((e) => ({ ok: false, error: String(e).slice(0, 300) })));
}
