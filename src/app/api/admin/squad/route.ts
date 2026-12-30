import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { decide, queue, squadSchema } from "@/lib/squad";

/**
 * The coupon queue for the editors (Bearer CRON_SECRET).
 *   GET ?status=review             what waits
 *   GET ?id=5&action=live|reject|fake[&reason=...]
 *   GET ?proof=5                   the photo a reader sent (deleted once decided)
 */
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams, key = p.get("key") || req.headers.get("authorization")?.replace("Bearer ", "");
  if (!process.env.CRON_SECRET || key !== process.env.CRON_SECRET) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (p.get("proof")) {
    await squadSchema();
    const { rows } = await pool.query(`SELECT proof FROM squad_coupons WHERE id = $1`, [Number(p.get("proof")) || 0]);
    return rows[0]?.proof ? new NextResponse(new Uint8Array(rows[0].proof), { headers: { "Content-Type": "image/webp", "Cache-Control": "no-store" } }) : NextResponse.json({ error: "No photo" }, { status: 404 });
  }
  if (p.get("id")) return NextResponse.json({ ok: true, changed: await decide(Number(p.get("id")) || 0, String(p.get("action")), String(p.get("reason") || "").slice(0, 200)) });
  return NextResponse.json({ ok: true, coupons: await queue(["review", "live", "rejected", "unconfirmed"].includes(p.get("status") || "") ? p.get("status")! : "review") });
}
