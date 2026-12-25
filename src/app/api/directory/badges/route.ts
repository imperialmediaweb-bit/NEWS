import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSiteByDomain } from "@/config/sites";
import { ownerBusinesses } from "@/lib/directory-owner";
import { BADGES, badgeSchema } from "@/lib/business-badges";

/** An owner saves the badges that describe their business. Owner link token required. */
export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  if (!site) return NextResponse.json({ error: "Unknown site" }, { status: 400 });
  const b = await req.json().catch(() => ({}));
  const own = await ownerBusinesses(String(b.token || ""), site.slug);
  const biz = own?.businesses.find((x: { id: number }) => x.id === Number(b.business_id));
  if (!own || !biz) return NextResponse.json({ error: "Your owner link has expired. Ask for a new one." }, { status: 401 });
  const keys = (Array.isArray(b.badges) ? b.badges : []).map(String).filter((k: string) => BADGES.some((x) => x[0] === k)).slice(0, 8);
  await badgeSchema();
  await pool.query(`UPDATE businesses SET badges = $2, updated_at = now() WHERE id = $1`, [biz.id, keys]);
  return NextResponse.json({ ok: true, badges: keys });
}
