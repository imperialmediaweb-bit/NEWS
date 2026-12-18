import { NextRequest, NextResponse } from "next/server";
import { getSiteByDomain } from "@/config/sites";
import { ownerBusinesses } from "@/lib/directory-owner";

/** An owner's or team member's portrait for the Verified Pro profile, or (kind=logo, free for every owner) the business logo. Owner link token required. */
export const dynamic = "force-dynamic";
const hits = new Map<string, number[]>();
export async function POST(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  if (!site) return NextResponse.json({ error: "Unknown site" }, { status: 400 });
  const f = await req.formData().catch(() => null);
  const own = await ownerBusinesses(String(f?.get("token") || ""), site.slug);
  const biz = own?.businesses.find((b: { id: number }) => b.id === Number(f?.get("business_id")));
  if (!own || !biz) return NextResponse.json({ error: "Your owner link has expired. Ask for a new one." }, { status: 401 });
  const now = Date.now(), arr = (hits.get(String(biz.id)) || []).filter((t) => now - t < 3600000);
  if (arr.length >= 30) return NextResponse.json({ error: "Too many uploads. Try again later." }, { status: 429 });
  arr.push(now); hits.set(String(biz.id), arr);
  const file = f?.get("photo");
  if (!(file instanceof Blob) || file.size < 1000 || file.size > 8e6) return NextResponse.json({ error: "Choose a photo (JPG or PNG, up to 8 MB)." }, { status: 400 });
  const logo = f?.get("kind") === "logo";
  const sharp = (await import("sharp")).default;
  const src = sharp(Buffer.from(await file.arrayBuffer())).rotate();
  // a logo is kept whole on white; a portrait is cropped square around the face
  const img = await (logo ? src.resize(600, 600, { fit: "contain", background: "#ffffff" }).flatten({ background: "#ffffff" }) : src.resize(400, 400, { fit: "cover", position: "attention" })).jpeg({ quality: 86, mozjpeg: true }).toBuffer().catch(() => null);
  if (!img) return NextResponse.json({ error: "That file isn't a photo we can read." }, { status: 400 });
  const { r2Put, r2Url } = await import("@/lib/r2");
  const k = `${logo ? "listing-logos" : "pro-people"}/${biz.id}-${Date.now().toString(36)}.jpg`;
  await r2Put(k, new Uint8Array(img), "image/jpeg");
  if (logo) {
    const pool = (await import("@/lib/db")).default;
    await pool.query(`ALTER TABLE businesses ADD COLUMN IF NOT EXISTS logo_url TEXT`);
    await pool.query(`UPDATE businesses SET logo_url = $2, updated_at = now() WHERE id = $1`, [biz.id, r2Url(k)]);
  }
  return NextResponse.json({ url: r2Url(k) });
}
