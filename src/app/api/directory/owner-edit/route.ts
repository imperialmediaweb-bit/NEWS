import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getSiteByDomain } from "@/config/sites";
import { r2Put, r2Ready, r2Url } from "@/lib/r2";
import { bannedReason } from "@/lib/paid";
import { catBySlug } from "@/lib/directory-categories";
import { ownerBusinesses } from "@/lib/directory-owner";
import { editListing, refreshListing } from "@/lib/listing-edit";

/** POST (multipart) from /directory/owner/edit: a signed-in owner changes their own page. It shows at once; a new name or town waits for a person. */
export const dynamic = "force-dynamic";
const clean = (v: FormDataEntryValue | null, max: number) => String(v ?? "").replace(/\u0000/g, "").trim().slice(0, max);
const url = (v: string) => (v && !/^https?:\/\//i.test(v) ? `https://${v}` : v);
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: NextRequest) {
  const site = getSiteByDomain((req.headers.get("host") || "").split(":")[0].replace(/^www\./, ""));
  if (!site) return bad("Unknown site");
  const f = await req.formData();
  const own = await ownerBusinesses(clean(f.get("token"), 64), site.slug);
  if (!own) return bad("Your link has expired. Open your dashboard and ask for a new one.", 401);
  const b = own.businesses.find((x: { id: number }) => x.id === Number(f.get("business_id")));
  if (!b) return bad("We couldn't find that page in your account.", 404);

  const d: Record<string, string> = {};
  for (const k of ["name", "category", "city", "address", "zip", "phone", "website", "hours", "description", "facebook", "instagram"]) d[k] = clean(f.get(k), k === "description" ? 2000 : 300);
  for (const k of ["website", "facebook", "instagram"]) {
    d[k] = url(d[k]);
    if (d[k] && d[k] !== b[k] && !/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(d[k])) return bad(`The ${k} address doesn't look right.`);
  }
  if (!d.name || !d.city || !catBySlug(d.category)) return bad("Business name, town and category are required.");
  if (!d.phone && !d.website) return bad("Keep a phone number or a website so customers can reach you.");
  // only what is new: a page already approved must stay editable
  const banned = bannedReason(...["name", "description", "website"].filter((k) => d[k] !== String(b[k] || "").trim()).map((k) => d[k]));
  if (banned) return bad(`We can't list businesses related to ${banned}.`);

  const photo = f.get("photo");
  if (photo && typeof photo !== "string" && photo.size > 0) {
    if (photo.size > 8 * 1024 * 1024 || !/^image\/(jpeg|png|webp)$/i.test(photo.type)) return bad("The photo must be JPG, PNG or WebP, up to 8 MB.");
    if (!r2Ready()) return bad("Photos can't be saved right now. Save without the photo.", 503);
    const key = `directory/${site.slug}/${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${photo.type.split("/")[1].replace("jpeg", "jpg")}`;
    try { await r2Put(key, new Uint8Array(await photo.arrayBuffer()), photo.type); d.photo_url = r2Url(key); }
    catch (e) { console.error("[owner-edit] photo:", (e as Error).message); return bad("The photo didn't upload. Try again, or save without it.", 503); }
  }

  const r = await editListing(b, d, { hideAddress: clean(f.get("hide_address"), 5) === "on", site: site.slug, email: own.email, owner: String(b.name) });
  if (r.tooMany) return bad("This page was changed many times today. Try again tomorrow.", 429);
  if (r.changed.length) await refreshListing(site.domain, b.slug);
  return NextResponse.json({ ok: true, changed: r.changed.length, waiting: r.waiting });
}
