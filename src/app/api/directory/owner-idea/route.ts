import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSiteByDomain } from "@/config/sites";
import { ownerBusinesses } from "@/lib/directory-owner";

/** Owners tell us which tool would help their business; we read them in admin (no notification). */
export const dynamic = "force-dynamic";
const hits = new Map<string, number[]>();
export async function POST(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  if (!site) return NextResponse.json({ error: "Unknown site" }, { status: 400 });
  const body = (await req.json().catch(() => ({}))) as { token?: string; business_id?: number; idea?: string; email?: string; business?: string; website?: string };
  if (body.website) return NextResponse.json({ ok: true }); // honeypot
  const idea = String(body.idea || "").replace(/<[^>]*>/g, "").trim().slice(0, 1500);
  if (idea.length < 5) return NextResponse.json({ error: "Tell us a bit more." }, { status: 400 });
  await pool.query(`CREATE TABLE IF NOT EXISTS owner_ideas (id SERIAL PRIMARY KEY, business_id INT, site_slug VARCHAR(100) NOT NULL, email TEXT, idea TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
    ALTER TABLE owner_ideas ALTER COLUMN business_id DROP NOT NULL; ALTER TABLE owner_ideas ADD COLUMN IF NOT EXISTS business_name TEXT;`);
  // from a visitor of the owners' page: email and business name instead of an owner link
  if (!body.token) {
    const email = String(body.email || "").trim().slice(0, 200), name = String(body.business || "").replace(/<[^>]*>/g, "").trim().slice(0, 160);
    if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) return NextResponse.json({ error: "Add your email so we can tell you when it's ready." }, { status: 400 });
    const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
    const now = Date.now(), arr = (hits.get(ip) || []).filter((t) => now - t < 3600000);
    if (arr.length >= 5) return NextResponse.json({ error: "Thanks! You've sent us plenty for now." }, { status: 429 });
    arr.push(now); hits.set(ip, arr);
    await pool.query(`INSERT INTO owner_ideas (business_id, site_slug, email, idea, business_name) VALUES (NULL, $1, $2, $3, $4)`, [site.slug, email, idea, name || null]);
    return NextResponse.json({ ok: true });
  }
  const own = await ownerBusinesses(String(body.token), site.slug);
  const biz = own?.businesses.find((b: { id: number }) => b.id === Number(body.business_id));
  if (!own || !biz) return NextResponse.json({ error: "Your owner link has expired. Ask for a new one." }, { status: 401 });
  const { rows } = await pool.query(`SELECT COUNT(*)::int n FROM owner_ideas WHERE business_id = $1 AND created_at > now() - interval '1 day'`, [biz.id]);
  if (rows[0].n >= 5) return NextResponse.json({ error: "Thanks! You've sent us plenty today." }, { status: 429 });
  await pool.query(`INSERT INTO owner_ideas (business_id, site_slug, email, idea) VALUES ($1, $2, $3, $4)`, [biz.id, site.slug, own.email, idea]);
  return NextResponse.json({ ok: true });
}
