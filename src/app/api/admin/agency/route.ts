import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { sites } from "@/config/sites";
import { ensureAgencyTable, agencyLink, agencyPlan } from "@/lib/agency-plans";

/**
 * Agencies by hand (one paying by invoice, or a test): list them, or
 * ?create=1&email=&agency=&plan=bronze|silver|gold|platinum (old: agency5|agency10|agency15)&site=  → its panel link;
 * ?id=&status=active|canceled to switch one on or off. Bearer CRON_SECRET.
 */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  if (!process.env.CRON_SECRET || token !== process.env.CRON_SECRET) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await ensureAgencyTable();
  const p = req.nextUrl.searchParams;
  if (p.get("create") === "1") {
    const plan = agencyPlan(p.get("plan") || "");
    const site = sites[p.get("site") || ""] || sites["nevada-express"] || Object.values(sites)[0];
    const email = (p.get("email") || "").trim().toLowerCase(), agency = (p.get("agency") || "").trim();
    if (!plan || !email || !agency) return NextResponse.json({ error: "email, agency and plan needed" }, { status: 400 });
    const { rows } = await pool.query<{ id: number }>(`INSERT INTO agency_subs (email, agency, plan, site_slug, stripe_subscription) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
      [email, agency, plan.id, site.slug, `manual:${Date.now()}`]);
    return NextResponse.json({ id: rows[0].id, link: agencyLink(site.domain, rows[0].id) });
  }
  if (p.get("id") && p.get("status")) {
    await pool.query(`UPDATE agency_subs SET status = $2 WHERE id = $1`, [Number(p.get("id")), p.get("status") === "active" ? "active" : "canceled"]);
    return NextResponse.json({ ok: true });
  }
  const { rows } = await pool.query(`SELECT id, email, agency, plan, site_slug, status, created_at FROM agency_subs ORDER BY id DESC LIMIT 100`);
  return NextResponse.json({ agencies: rows });
}
