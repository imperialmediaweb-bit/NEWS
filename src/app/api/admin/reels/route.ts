import { NextRequest, NextResponse } from "next/server";
import { sites } from "@/config/sites";
import { modelNote } from "@/lib/reels/script";
import { listReels, makeReel, makeWeatherReel, postReel, rejectReel, setSetting, setting } from "@/lib/reels";

/**
 * GET  /api/admin/reels              the last videos and the settings
 * POST /api/admin/reels { site, article? }   makes one video now, in the background; it only waits for approval, nothing is posted
 * POST /api/admin/reels { site, weather: true }   makes the morning weather video now; it waits like any other
 * POST /api/admin/reels { post: id, video }   publishes one approved video; video is its exact address, so a remade one is never sent by mistake
 * POST /api/admin/reels { on: true|false, autopost: true|false }   daily videos on or off, publishing without approval on or off
 * POST /api/admin/reels { reject: id }   drops a waiting video
 */
export const dynamic = "force-dynamic";
export const maxDuration = 600;
const allowed = (req: NextRequest) => !!process.env.CRON_SECRET && req.headers.get("authorization") === `Bearer ${process.env.CRON_SECRET}`;

export async function GET(req: NextRequest) {
  if (!allowed(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ on: await setting("reels_on", "0"), autopost: await setting("reels_autopost", "0"), sites: await setting("reels_sites", "florida-express,texas-express"), voice: !!process.env.AZURE_SPEECH_KEY, model: modelNote, reels: await listReels() });
}

export async function POST(req: NextRequest) {
  if (!allowed(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const j = await req.json().catch(() => ({}));
  if (j.reject) {
    await rejectReel(Number(j.reject));
    return NextResponse.json({ reel: (await listReels(200)).find((x) => x.id === Number(j.reject))?.status });
  }
  if (typeof j.on === "boolean" || typeof j.autopost === "boolean") {
    if (typeof j.on === "boolean") await setSetting("reels_on", j.on ? "1" : "0");
    if (typeof j.autopost === "boolean") await setSetting("reels_autopost", j.autopost ? "1" : "0");
    return NextResponse.json({ on: await setting("reels_on", "0"), autopost: await setting("reels_autopost", "0") });
  }
  if (j.post) {
    const reel = (await listReels(200)).find((x) => x.id === Number(j.post));
    if (!reel || !j.video || reel.video_url !== j.video) return NextResponse.json({ error: "not the approved video" }, { status: 409 });
    return NextResponse.json(await postReel(reel.id));
  }
  if (!sites[j.site]) return NextResponse.json({ error: "unknown site" }, { status: 400 });
  void (j.weather === true ? makeWeatherReel(j.site) : makeReel(j.site, Number(j.article) || undefined)).then((r) => { modelNote.last = `${j.site}: ${r.note.slice(0, 300)}`; console.log("[reels]", JSON.stringify(r).slice(0, 400)); }, (e) => console.error("[reels]", e));
  return NextResponse.json({ started: true });
}
