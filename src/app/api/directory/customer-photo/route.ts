import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import pool from "@/lib/db";
import { getSiteByDomain } from "@/config/sites";
import { Resend } from "resend";
import { photoSchema, photoSig } from "@/lib/customer-photos";
import { sendCustomer, customerEmail } from "@/lib/customer-email";

/**
 * POST: a customer's photo of a listed business (multipart: photo, business_id, name, email,
 * caption, consent). GET ?p=&a=approve|reject&s=: the owner's decision from the email link.
 */
export const dynamic = "force-dynamic";
const clean = (v: unknown, max: number) => String(v ?? "").replace(/\u0000/g, "").trim().slice(0, max);

export async function POST(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  if (!site) return NextResponse.json({ error: "Unknown site" }, { status: 400 });
  const f = await req.formData().catch(() => null);
  if (!f || clean(f.get("company_url"), 10)) return NextResponse.json({ ok: true });
  const id = Number(f.get("business_id")), name = clean(f.get("name"), 80), email = clean(f.get("email"), 200), caption = clean(f.get("caption"), 140);
  if (!name || !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) return NextResponse.json({ error: "Please give your name and email (the email is not shown)." }, { status: 400 });
  if (f.get("consent") !== "on") return NextResponse.json({ error: "Please confirm you took the photo and it can be shown." }, { status: 400 });
  if (/https?:|www\./i.test(caption)) return NextResponse.json({ error: "Please leave links out of the caption." }, { status: 400 });
  const file = f.get("photo");
  if (!(file instanceof Blob) || file.size < 5000 || file.size > 10e6) return NextResponse.json({ error: "Choose a photo (JPG, PNG or HEIC as JPG, up to 10 MB)." }, { status: 400 });
  await photoSchema();
  const { rows: bz } = await pool.query(`SELECT id, name, owner_email FROM businesses WHERE id = $1 AND site_slug = $2 AND status = 'active'`, [id, site.slug]);
  const biz = bz[0];
  if (!biz) return NextResponse.json({ error: "Business not found." }, { status: 404 });
  const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const ipHash = crypto.createHash("sha256").update(`${ip}:${process.env.CRON_SECRET || ""}`).digest("hex").slice(0, 32);
  const { rows: rc } = await pool.query(`SELECT count(*)::int n FROM customer_photos WHERE ip_hash = $1 AND created_at > now() - interval '1 day'`, [ipHash]);
  if (rc[0].n >= 6) return NextResponse.json({ error: "That's enough photos for today, thank you! Try again tomorrow." }, { status: 429 });
  const sharp = (await import("sharp")).default;
  const img = await sharp(Buffer.from(await file.arrayBuffer())).rotate().resize(1400, 1400, { fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toBuffer().catch(() => null);
  if (!img) return NextResponse.json({ error: "That file isn't a photo we can read." }, { status: 400 });
  const { r2Put, r2Url } = await import("@/lib/r2");
  const key = `customer-photos/${id}-${Date.now().toString(36)}.webp`;
  await r2Put(key, new Uint8Array(img), "image/webp");
  const { rows } = await pool.query(`INSERT INTO customer_photos (business_id, url, caption, author, email, ip_hash) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`, [id, r2Url(key), caption || null, name, email, ipHash]);
  const pid = rows[0].id as number;
  if (biz.owner_email && process.env.RESEND_API_KEY) {
    const e = (x: string) => x.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);
    const link = (a: string) => `https://${site.domain}/api/directory/customer-photo?p=${pid}&a=${a}&s=${photoSig(pid, a)}`;
    await sendCustomer(new Resend(process.env.RESEND_API_KEY), site.name, {
      to: biz.owner_email, subject: `A customer shared a photo of ${biz.name}`,
      html: customerEmail({ site: site.name, domain: site.domain, accent: site.accent, title: "New customer photo",
        intro: `<p>${e(name.split(" ")[0])} shared a photo of ${e(biz.name)} on ${e(site.name)}${caption ? `: <i>“${e(caption)}”</i>` : ""}.</p><p><img src="${r2Url(key)}" alt="" style="max-width:100%;border-radius:10px"></p><p>It appears on your page only if you approve it.</p>`,
        button: { label: "Approve the photo ›", href: link("approve") }, body: `<p><a href="${link("reject")}">Don't show it</a></p>` }),
    }).catch(() => null);
  }
  return NextResponse.json({ ok: true, owner: !!biz.owner_email });
}

export async function GET(req: NextRequest) {
  const p = Number(req.nextUrl.searchParams.get("p")), a = req.nextUrl.searchParams.get("a") || "", s = req.nextUrl.searchParams.get("s") || "";
  const host = req.headers.get("host") || "";
  if (!p || !["approve", "reject"].includes(a) || s !== photoSig(p, a)) return NextResponse.redirect(`https://${host}/directory`, 303);
  await photoSchema();
  await pool.query(`UPDATE customer_photos SET status = $2 WHERE id = $1`, [p, a === "approve" ? "approved" : "rejected"]);
  const { rows } = await pool.query(`SELECT b.slug FROM customer_photos c JOIN businesses b ON b.id = c.business_id WHERE c.id = $1`, [p]);
  return NextResponse.redirect(`https://${host}/directory/listing/${rows[0]?.slug || ""}#customer-photos`, 303);
}
