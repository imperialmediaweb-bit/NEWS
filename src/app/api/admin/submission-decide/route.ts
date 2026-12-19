import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { sites } from "@/config/sites";
import { ensureSubmissionsTable } from "@/lib/submissions";
import { insertFeedItem } from "@/lib/pipeline/dedup";

/**
 * Approve or reject a reader submission without the admin page's form (which can miss when the
 * page and the click reach different deployments). Same effect as the page.
 *   GET ?id=12&action=approve|reject[&note=...]   (Bearer CRON_SECRET)
 *   GET ?q=words                                   find pending submissions by title
 */
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const key = p.get("key") || req.headers.get("authorization")?.replace("Bearer ", "");
  if (!process.env.CRON_SECRET || key !== process.env.CRON_SECRET) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await ensureSubmissionsTable();
  if (p.get("q")) {
    const { rows } = await pool.query(`SELECT id, site_slug, type, title, event_date, status FROM submissions WHERE title ILIKE $1 ORDER BY id DESC LIMIT 10`, [`%${p.get("q")}%`]);
    return NextResponse.json({ found: rows });
  }
  const id = Number(p.get("id")), action = p.get("action"), note = String(p.get("note") || "").slice(0, 500);
  if (!id || (action !== "approve" && action !== "reject")) return NextResponse.json({ error: "id and action=approve|reject" }, { status: 400 });
  const { rows } = await pool.query(`SELECT * FROM submissions WHERE id = $1 AND status = 'pending'`, [id]);
  const s = rows[0];
  if (!s) return NextResponse.json({ error: "not pending" }, { status: 404 });
  if (action === "approve" && s.type !== "closing") {
    const section = s.type === "event" ? "life" : "local-news";
    const facts = [s.city ? `Place: ${s.city}, ${s.state}.` : `State: ${s.state}.`, s.event_date ? `When: ${s.event_date}.` : "", `Submitted to the newsroom by a reader, ${s.name}.`].filter(Boolean).join(" ");
    await insertFeedItem({
      guid: `submission:${s.id}`, title: s.title, link: `https://${sites[s.site_slug]?.domain || ""}/submit#${s.id}`,
      description: `${s.photo_url ? `<!--img:${s.photo_url}-->` : ""}${s.body}\n\n${facts}${note ? `\n\nCorrection from the organizer, which replaces anything above that conflicts with it: ${note}` : ""}`,
      pubDate: new Date().toISOString(), source: `Reader submission (${s.name})`,
    }, `reader:${s.type}`, section, s.state);
  }
  await pool.query(`UPDATE submissions SET status = $2, note = $3, reviewed_at = now() WHERE id = $1`, [id, action === "approve" ? "approved" : "rejected", note || null]);
  return NextResponse.json({ ok: true, id, status: action === "approve" ? "approved" : "rejected" });
}
