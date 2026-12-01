import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import pool from "@/lib/db";
import { getSiteByDomain } from "@/config/sites";
import { Resend } from "resend";

/** "Report this review": flags it for the admin (who decides) and tells the newsroom. One report per address per review. */
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  const f = await req.formData().catch(() => null);
  const id = Number(f?.get("id")), reason = String(f?.get("reason") || "").slice(0, 300);
  const back = String(f?.get("back") || "/directory").startsWith("/") ? String(f?.get("back")) : "/directory";
  if (!site || !id) return NextResponse.redirect(new URL(back, req.url), 303);
  await pool.query(`ALTER TABLE business_reviews ADD COLUMN IF NOT EXISTS reports INT NOT NULL DEFAULT 0;
    CREATE TABLE IF NOT EXISTS review_reports (review_id INT NOT NULL, ip_hash TEXT NOT NULL, reason TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (review_id, ip_hash))`);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "?";
  const ipHash = crypto.createHash("sha256").update(`${process.env.CRON_SECRET || ""}:${ip}`).digest("hex").slice(0, 32);
  const { rowCount } = await pool.query(`INSERT INTO review_reports (review_id, ip_hash, reason) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`, [id, ipHash, reason || null]);
  if (rowCount) {
    const { rows } = await pool.query(`UPDATE business_reviews r SET reports = reports + 1 FROM businesses b WHERE r.id = $1 AND b.id = r.business_id RETURNING r.body, r.rating, b.name, b.slug`, [id]);
    if (rows[0] && process.env.RESEND_API_KEY && process.env.NOTIFY_REVIEW_REPORTS === "1") {
      const e = (x: unknown) => String(x ?? "").replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c]!);
      await new Resend(process.env.RESEND_API_KEY).emails.send({
        from: `${site.name} <contact@alabama-express.com>`, to: process.env.SUBMISSIONS_EMAIL || "ainewss2023@gmail.com",
        subject: `[Directory] Review reported: ${rows[0].name}`.slice(0, 180),
        html: `<p>A ${rows[0].rating}★ review of <b>${e(rows[0].name)}</b> on ${site.name} was reported${reason ? `: “${e(reason)}”` : ""}.</p><blockquote>${e(rows[0].body)}</blockquote><p>Hide it in <a href="${process.env.ADMIN_URL || "https://news-production-dd80.up.railway.app"}/admin/directory">admin / directory</a> only if it is spam, a threat, hate, personal data or not about a real visit. Honest negative reviews stay.</p>`,
      }).catch(() => null);
    }
  }
  return NextResponse.redirect(new URL(`${back}${back.includes("?") ? "&" : "?"}reported=1#reviews`, req.url), 303);
}
