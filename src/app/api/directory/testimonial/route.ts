import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSiteByDomain } from "@/config/sites";
import { ensureTestimonials, testimonialSig } from "@/lib/guide-testimonials";

/** Stores an owner's testimonial about the guide as pending (shown only with consent, after approval). */
export async function POST(req: NextRequest) {
  const host = req.headers.get("host") || "";
  const site = getSiteByDomain(host);
  const f = await req.formData();
  const id = Number(f.get("b")), s = String(f.get("s") || "");
  const back = (q: string) => NextResponse.redirect(`https://${site?.domain || host}/directory/testimonial?b=${id}&s=${encodeURIComponent(s)}&${q}`, 303);
  if (!id || s !== testimonialSig(id)) return NextResponse.redirect(`https://${site?.domain || host}/directory`, 303);
  const body = String(f.get("body") || "").replace(/\s+/g, " ").trim().slice(0, 800);
  const name = String(f.get("name") || "").trim().slice(0, 80);
  const role = String(f.get("role") || "").trim().slice(0, 80) || null;
  const rating = [1, 2, 3, 4, 5].includes(Number(f.get("rating"))) ? Number(f.get("rating")) : null;
  if (body.length < 20 || !name || /https?:\/\/|www\./i.test(body)) return back("error=1");
  await ensureTestimonials();
  const { rows } = await pool.query<{ site_slug: string }>(`SELECT site_slug FROM businesses WHERE id = $1`, [id]);
  if (!rows[0]) return back("error=1");
  // without consent it is feedback for us only, never shown
  const status = f.get("consent") === "on" ? "pending" : "private";
  await pool.query(`INSERT INTO guide_testimonials (business_id, site_slug, name, role, body, rating, status) VALUES ($1,$2,$3,$4,$5,$6,$7)
    ON CONFLICT (business_id) DO UPDATE SET name = EXCLUDED.name, role = EXCLUDED.role, body = EXCLUDED.body, rating = EXCLUDED.rating, status = EXCLUDED.status, created_at = now()`,
    [id, rows[0].site_slug, name, role, body, rating, status]);
  return back("sent=1");
}
