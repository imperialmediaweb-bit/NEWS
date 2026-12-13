import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { rcSchema, rcPhase, rcPath } from "@/lib/readers-choice";

/** The emailed link: the vote counts from now on. */
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const t = (req.nextUrl.searchParams.get("t") || "").slice(0, 64);
  await rcSchema();
  const open = rcPhase() === "open";
  const { rows } = open
    ? await pool.query(`UPDATE rc_votes SET verified = TRUE, verified_at = now() WHERE token = $1 AND NOT verified RETURNING city_slug, category`, [t])
    : { rows: [] as { city_slug: string; category: string }[] };
  const { rows: v } = rows[0] ? { rows } : await pool.query(`SELECT city_slug, category FROM rc_votes WHERE token = $1`, [t]);
  const host = (req.headers.get("host") || "").split(":")[0];
  const to = v[0] ? `${rcPath(v[0].city_slug, v[0].category)}?${open ? "voted=1" : "closed=1"}` : "/readers-choice";
  return NextResponse.redirect(new URL(to, `https://${host}`));
}
