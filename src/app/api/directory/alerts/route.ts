import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSiteByDomain } from "@/config/sites";
import { getBusiness } from "@/lib/directory";
import { alertsSchema, follow } from "@/lib/biz-alerts";

/** Follow a business (POST {slug, email}); confirm (?confirm=token) and stop (?stop=token) from the emails. */
export const dynamic = "force-dynamic";
const recent = new Map<string, number[]>();
export async function POST(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  const b = (await req.json().catch(() => ({}))) as Record<string, string>;
  if (!site) return NextResponse.json({ error: "Unknown site" }, { status: 400 });
  if (b.website) return NextResponse.json({ ok: true });
  const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  const now = Date.now(), arr = (recent.get(ip) || []).filter((t) => now - t < 3600000);
  if (arr.length >= 8) return NextResponse.json({ error: "Too many requests. Try later." }, { status: 429 });
  arr.push(now); recent.set(ip, arr);
  const email = String(b.email || "").trim().toLowerCase().slice(0, 200);
  if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) return NextResponse.json({ error: "Please give a valid email." }, { status: 400 });
  const biz = await getBusiness(site.slug, String(b.slug || ""));
  if (!biz) return NextResponse.json({ error: "Business not found." }, { status: 404 });
  await follow(site.slug, biz.id, biz.name, email);
  return NextResponse.json({ ok: true });
}
export async function GET(req: NextRequest) {
  await alertsSchema();
  const host = (req.headers.get("host") || "").split(":")[0];
  const c = (req.nextUrl.searchParams.get("confirm") || "").slice(0, 64), s = (req.nextUrl.searchParams.get("stop") || "").slice(0, 64);
  const { rows } = c
    ? await pool.query(`UPDATE business_followers f SET confirmed = TRUE, last_sent = now() FROM businesses b WHERE f.token = $1 AND b.id = f.business_id RETURNING b.slug`, [c])
    : s ? await pool.query(`DELETE FROM business_followers f USING businesses b WHERE f.token = $1 AND b.id = f.business_id RETURNING b.slug`, [s]) : { rows: [] as { slug: string }[] };
  return NextResponse.redirect(new URL(rows[0] ? `/directory/listing/${rows[0].slug}?alerts=${c ? "on" : "off"}` : "/directory", `https://${host}`));
}
