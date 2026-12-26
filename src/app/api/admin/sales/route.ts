import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";

/** Read-only: every paid order between ?from= and ?to= (YYYY-MM-DD), with totals by product and site. */
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const key = req.nextUrl.searchParams.get("key") || req.headers.get("authorization")?.replace("Bearer ", "");
  if (!process.env.CRON_SECRET || key !== process.env.CRON_SECRET) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const d = (k: string, def: string) => (/^\d{4}-\d{2}-\d{2}$/.test(req.nextUrl.searchParams.get(k) || "") ? req.nextUrl.searchParams.get(k)! : def);
  const from = d("from", new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10)), to = d("to", "2999-01-01");
  const { rows } = await pool.query(
    `SELECT id, site_slug AS site, product, cents, status, business, COALESCE(paid_at, created_at) AS at, source_info AS source
       FROM paid_orders WHERE status NOT IN ('awaiting_payment', 'cancelled', 'refunded') AND COALESCE(paid_at, created_at) >= $1::date AND COALESCE(paid_at, created_at) < $2::date + 1
      ORDER BY at`, [from, to]);
  const sum = (key: "product" | "site") => rows.reduce((m: Record<string, { n: number; usd: number }>, r) => { const k = r[key]; m[k] ??= { n: 0, usd: 0 }; m[k].n++; m[k].usd += r.cents / 100; return m; }, {});
  return NextResponse.json({ from, to, count: rows.length, usd: rows.reduce((n, r) => n + r.cents / 100, 0), byProduct: sum("product"), bySite: sum("site"), orders: rows });
}
