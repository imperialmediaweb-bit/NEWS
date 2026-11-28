import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { ensurePaidTable } from "@/lib/paid";
import { publishPaidOrder, type PaidOrder } from "@/lib/paid-publish";

/** Publish one paid order right away: GET ?id=ORDER_ID (admin key). Same as the Publish button in /admin/paid. */
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const key = req.nextUrl.searchParams.get("key") || req.headers.get("authorization")?.replace("Bearer ", "");
  if (!process.env.CRON_SECRET || key !== process.env.CRON_SECRET) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await ensurePaidTable();
  const id = Number(req.nextUrl.searchParams.get("id"));
  const title = req.nextUrl.searchParams.get("title");
  const { rows } = id
    ? await pool.query(`SELECT * FROM paid_orders WHERE id = $1 AND status = 'paid'`, [id])
    : await pool.query(`SELECT * FROM paid_orders WHERE status = 'paid' AND title ILIKE $1 ORDER BY id DESC LIMIT 1`, [`%${title || "§"}%`]);
  const o = rows[0] as PaidOrder | undefined;
  if (!o) return NextResponse.json({ error: "No paid, unpublished order found" }, { status: 404 });
  const path = await publishPaidOrder(o);
  return NextResponse.json({ ok: !!path, id: o.id, path });
}
