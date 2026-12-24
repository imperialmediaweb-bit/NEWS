import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { photoSchema } from "@/lib/customer-photos";

/** Customer photos waiting (mostly on listings without an owner): GET list, ?approve=ID, ?reject=ID. */
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const key = req.nextUrl.searchParams.get("key") || req.headers.get("authorization")?.replace("Bearer ", "");
  if (!process.env.CRON_SECRET || key !== process.env.CRON_SECRET) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await photoSchema();
  const ap = Number(req.nextUrl.searchParams.get("approve")), rj = Number(req.nextUrl.searchParams.get("reject"));
  if (ap) await pool.query(`UPDATE customer_photos SET status = 'approved' WHERE id = $1`, [ap]);
  if (rj) await pool.query(`UPDATE customer_photos SET status = 'rejected' WHERE id = $1`, [rj]);
  const { rows } = await pool.query(`SELECT c.id, c.url, c.caption, c.author, c.status, c.created_at, b.name, b.site_slug, b.slug FROM customer_photos c JOIN businesses b ON b.id = c.business_id ORDER BY c.created_at DESC LIMIT 100`);
  return NextResponse.json({ photos: rows });
}
