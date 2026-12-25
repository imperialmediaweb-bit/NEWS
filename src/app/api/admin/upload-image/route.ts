import { NextRequest, NextResponse } from "next/server";
import { storeImage, storeImageBuffer } from "@/lib/pipeline/image-store";

/** Store a photo sent with a press release: POST multipart {file, name} → its CDN URL. Bearer CRON_SECRET. */
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  // JSON {url, name}: fetch a client's own photo from its website and store it
  if ((req.headers.get("content-type") || "").includes("application/json")) {
    const j = await req.json().catch(() => ({}));
    if (!/^https:\/\//.test(String(j.url || ""))) return NextResponse.json({ error: "url required" }, { status: 400 });
    const u = await storeImage(String(j.url), String(j.name || ""), true).catch((e) => String(e?.message || e));
    return u && u.startsWith("http") ? NextResponse.json({ url: u }) : NextResponse.json({ error: u || "storage not ready" }, { status: 502 });
  }
  const form = await req.formData();
  const file = form.get("file");
  if (!file || typeof file === "string" || file.size === 0 || file.size > 15 * 1024 * 1024 || !/^image\/(jpeg|png|webp)$/i.test(file.type)) return NextResponse.json({ error: "a JPG, PNG or WebP up to 15 MB" }, { status: 400 });
  const url = await storeImageBuffer(Buffer.from(await file.arrayBuffer()), String(form.get("name") || ""));
  return url ? NextResponse.json({ url }) : NextResponse.json({ error: "storage not ready" }, { status: 500 });
}
