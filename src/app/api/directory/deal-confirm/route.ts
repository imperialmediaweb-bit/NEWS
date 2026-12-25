import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import pool from "@/lib/db";
import { getSiteByDomain } from "@/config/sites";
import { dealSig } from "@/lib/deal-sig";

/** Owner clicks the email link: the free Express coupon goes live. */
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  const id = Number(req.nextUrl.searchParams.get("id"));
  const sig = String(req.nextUrl.searchParams.get("s") || "");
  const good = dealSig(id);
  if (!site || !Number.isInteger(id) || sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return new NextResponse("Link not valid.", { status: 400 });
  const { rows } = await pool.query(`UPDATE business_deals d SET status = 'live' FROM businesses b WHERE d.id = $1 AND d.site_slug = $2 AND b.id = d.business_id AND d.status IN ('pending_confirm','live') RETURNING b.slug`, [id, site.slug]);
  if (!rows.length) return new NextResponse("This coupon was not found or was removed.", { status: 404 });
  return NextResponse.redirect(`https://${site.domain}/directory/coupon/${id}?new=1`, 303);
}
