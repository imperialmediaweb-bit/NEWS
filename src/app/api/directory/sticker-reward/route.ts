import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import pool from "@/lib/db";
import { getSiteByDomain } from "@/config/sites";
import { ownerBusinesses } from "@/lib/directory-owner";
import { r2Put, r2Ready, r2Url } from "@/lib/r2";
import { rewardSchema, rewardOf, checkBadge, checkPhoto } from "@/lib/sticker-reward";

/** The owner proves the sticker (photo) or the badge (page address); approved once per business. */
export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  if (!site) return NextResponse.json({ error: "Unknown site" }, { status: 400 });
  const form = await req.formData();
  const own = await ownerBusinesses(String(form.get("token") || ""), site.slug);
  const b = own?.businesses.find((x: { id: number }) => x.id === Number(form.get("business_id")));
  if (!own || !b) return NextResponse.json({ error: "Your owner link has expired. Ask for a new one." }, { status: 401 });
  await rewardSchema();
  const prev = await rewardOf(b.id);
  if (prev?.status === "approved") return NextResponse.json({ ok: true, approved: true, already: true });
  const { rows: tries } = await pool.query(`SELECT COUNT(*)::int n FROM sticker_rewards WHERE business_id = $1 AND created_at > now() - interval '24 hours'`, [b.id]);
  if ((tries[0]?.n || 0) >= 5) return NextResponse.json({ error: "Too many tries today. Try again tomorrow." }, { status: 429 });
  const pageUrl = String(form.get("page_url") || "").trim().slice(0, 500);
  const photo = form.get("photo");
  let kind = "", proof = "", verdict: { ok: boolean; reason: string } | null = null;
  if (pageUrl) {
    kind = "badge"; proof = pageUrl;
    verdict = await checkBadge(b, pageUrl);
  } else if (photo && typeof photo !== "string" && photo.size > 0) {
    if (photo.size > 8 * 1024 * 1024 || !/^image\/(jpeg|png|webp)$/i.test(photo.type)) return NextResponse.json({ error: "The photo must be JPG, PNG or WebP, up to 8 MB." }, { status: 400 });
    if (!r2Ready()) return NextResponse.json({ error: "Photo upload isn't available right now. Use the website badge instead." }, { status: 503 });
    const key = `stickers/${site.slug}/${b.id}-${crypto.randomBytes(5).toString("hex")}.${photo.type.split("/")[1].replace("jpeg", "jpg")}`;
    await r2Put(key, new Uint8Array(await photo.arrayBuffer()), photo.type);
    kind = "photo"; proof = r2Url(key);
    verdict = await checkPhoto(proof, site.name);
    if (!verdict) verdict = { ok: false, reason: "We couldn't check the photo right now. Please try again in a few minutes." };
  } else return NextResponse.json({ error: "Send a photo of the sticker, or the address of the page with the badge." }, { status: 400 });
  await pool.query(`INSERT INTO sticker_rewards (business_id, kind, proof, status, reason) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING`,
    [b.id, kind, proof, verdict.ok ? "approved" : "rejected", verdict.reason]);
  return NextResponse.json(verdict.ok ? { ok: true, approved: true } : { ok: false, error: verdict.reason });
}
