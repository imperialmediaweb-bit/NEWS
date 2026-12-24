import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { ensureTestimonials } from "@/lib/guide-testimonials";

/** Owner testimonials about the guide: GET (list, newest first), ?approve=ID, ?hide=ID (admin key). */
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const key = q.get("key") || req.headers.get("authorization")?.replace("Bearer ", "");
  if (!process.env.CRON_SECRET || key !== process.env.CRON_SECRET) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await ensureTestimonials();
  const approve = Number(q.get("approve")), hide = Number(q.get("hide"));
  // only answers given with consent can be approved
  if (approve) await pool.query(`UPDATE guide_testimonials SET status = 'approved' WHERE id = $1 AND status = 'pending'`, [approve]);
  if (hide) await pool.query(`UPDATE guide_testimonials SET status = 'hidden' WHERE id = $1 AND status <> 'private'`, [hide]);
  const { rows } = await pool.query(`SELECT t.id, t.status, t.rating, t.name, t.role, t.body, b.name AS business, b.city, t.site_slug, t.created_at
    FROM guide_testimonials t JOIN businesses b ON b.id = t.business_id ORDER BY t.created_at DESC LIMIT 100`);
  const { rows: asks } = await pool.query(`SELECT COUNT(*)::int n FROM testimonial_asks`);
  return NextResponse.json({ asked: asks[0]?.n || 0, testimonials: rows });
}
