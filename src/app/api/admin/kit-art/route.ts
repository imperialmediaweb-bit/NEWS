import { NextRequest, NextResponse } from "next/server";
import { makeKitArt, KIT_PIECES, type KitPiece } from "@/lib/kit-art";
import { sites } from "@/config/sites";

/** Make the kit artwork for one paper: POST ?site=georgia-express&piece=window|car|social|certificate&quality=high (Bearer CRON_SECRET). Costs one OpenAI image. */
export const dynamic = "force-dynamic";
export const maxDuration = 300;
export async function POST(req: NextRequest) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const site = req.nextUrl.searchParams.get("site") || "", piece = req.nextUrl.searchParams.get("piece") || "";
  if (!sites[site] || !(piece in KIT_PIECES)) return NextResponse.json({ error: "site and piece (window|car|social|certificate) required" }, { status: 400 });
  const quality = ["low", "medium", "high"].includes(req.nextUrl.searchParams.get("quality") || "") ? req.nextUrl.searchParams.get("quality")! : "medium";
  try {
    const t0 = Date.now();
    const url = await makeKitArt(site, piece as KitPiece, quality);
    return NextResponse.json({ ok: true, url, ms: Date.now() - t0 });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e).slice(0, 300) }, { status: 200 });
  }
}
