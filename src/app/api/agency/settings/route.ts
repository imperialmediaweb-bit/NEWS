import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import pool from "@/lib/db";
import { r2Put, r2Ready, r2Url } from "@/lib/r2";
import { agencyFromLink } from "@/lib/agency-plans";

/** The agency's name and logo for its white-label PDFs. */
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const form = await req.formData();
  const a = String(form.get("a") || ""), t = String(form.get("t") || "");
  const back = (q: string) => NextResponse.redirect(`https://${host}/agency-plans/submit?a=${encodeURIComponent(a)}&t=${encodeURIComponent(t)}&${q}#settings`, 303);
  const ag = await agencyFromLink(a, t);
  if (!ag) return NextResponse.redirect(`https://${host}/agency-plans`, 303);
  const name = String(form.get("display_name") || "").replace(/\s+/g, " ").trim().slice(0, 80);
  let logo = ag.logo_url;
  const file = form.get("logo");
  if (form.get("remove_logo") === "on") logo = null;
  else if (file && typeof file !== "string" && file.size > 0) {
    if (file.size > 4 * 1024 * 1024 || !/^image\/(jpeg|png|webp)$/i.test(file.type)) return back("error=logo");
    if (!r2Ready()) return back("error=logo");
    const png = await sharp(Buffer.from(await file.arrayBuffer())).resize({ width: 800, height: 300, fit: "inside", withoutEnlargement: true }).png().toBuffer().catch(() => null);
    if (!png) return back("error=logo");
    const key = `agency/${ag.id}/logo-${Date.now()}.png`;
    await r2Put(key, new Uint8Array(png), "image/png");
    logo = r2Url(key);
  }
  await pool.query(`UPDATE agency_subs SET display_name = $2, logo_url = $3 WHERE id = $1`, [ag.id, name || null, logo]);
  return back("saved=1");
}
