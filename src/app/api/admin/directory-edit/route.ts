import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";

/**
 * Admin correction of a listing (renamed business, new website...):
 *   GET ?site=florida-express&q=Bonobo                 -> find listings by name
 *   GET ?id=123&name=New%20Name&website=https://...   -> update those fields
 */
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const key = p.get("key") || req.headers.get("authorization")?.replace("Bearer ", "");
  if (!process.env.CRON_SECRET || key !== process.env.CRON_SECRET) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = Number(p.get("id"));
  if (!id) {
    const { rows } = await pool.query(`SELECT id, name, slug, city, website, phone, owner_email, status FROM businesses WHERE site_slug = $1 AND name ILIKE $2 ORDER BY id LIMIT 20`, [p.get("site") || "", `%${p.get("q") || "§"}%`]);
    return NextResponse.json({ found: rows });
  }
  const sets: string[] = [], vals: unknown[] = [id];
  for (const f of ["name", "website", "phone", "address", "owner_email"]) {
    const v = p.get(f);
    if (v !== null) { vals.push(v.slice(0, 300) || null); sets.push(`${f} = $${vals.length}`); }
  }
  if (!sets.length) return NextResponse.json({ error: "nothing to change" }, { status: 400 });
  const { rows } = await pool.query(`UPDATE businesses SET ${sets.join(", ")}, updated_at = now() WHERE id = $1 RETURNING id, name, slug, city, website, phone`, vals);
  return NextResponse.json({ updated: rows[0] || null });
}
