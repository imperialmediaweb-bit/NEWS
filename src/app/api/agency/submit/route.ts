import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import pool from "@/lib/db";
import { sites, getSiteByDomain } from "@/config/sites";
import { ensurePaidTable, bannedReason } from "@/lib/paid";
import { r2Put, r2Ready, r2Url } from "@/lib/r2";
import { agencyFromLink, agencyPlan } from "@/lib/agency-plans";

/**
 * An agency sends one article from its private page: checked against its monthly count and the
 * banned list, saved as a paid press release (cents 0) on the paper it picked, and published by
 * the usual paid pipeline about 30 minutes later (the editor can still stop it in /admin/paid).
 */
export const dynamic = "force-dynamic";
const clean = (v: FormDataEntryValue | null, n: number) => String(v || "").replace(/[ \t]+/g, " ").trim().slice(0, n);

export async function POST(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const here = getSiteByDomain(host);
  const form = await req.formData();
  const a = clean(form.get("a"), 12), t = clean(form.get("t"), 40);
  const back = (q: string) => NextResponse.redirect(`https://${here?.domain || host}/agency-plans/submit?a=${encodeURIComponent(a)}&t=${encodeURIComponent(t)}&${q}`, 303);
  const ag = await agencyFromLink(a, t);
  if (!ag) return NextResponse.redirect(`https://${here?.domain || host}/agency-plans`, 303);
  const plan = agencyPlan(ag.plan);
  if (ag.status !== "active" || !plan) return back("error=inactive");
  if (ag.used >= plan.quota) return back("error=quota");

  const paper = sites[clean(form.get("paper"), 100)];
  const title = clean(form.get("title"), 160);
  const body = String(form.get("body") || "").replace(/\r/g, "").trim().slice(0, 12000);
  const client = clean(form.get("client"), 160);
  const website = clean(form.get("website"), 300);
  if (!paper) return back("error=paper");
  if (title.length < 8 || body.length < 80 || !client) return back("error=text");
  if (website && !/^https?:\/\//i.test(website)) return back("error=website");
  // each article of the plan is a different release: the same one again is refused (one article on
  // many papers is the All 50 States product)
  const { rows: same } = await pool.query(
    `SELECT 1 FROM paid_orders WHERE source_info = $1 AND (lower(title) = lower($2) OR left(regexp_replace(lower(body), '\\s+', ' ', 'g'), 400) = left(regexp_replace(lower($3), '\\s+', ' ', 'g'), 400)) LIMIT 1`,
    [`agency:${ag.id}`, title, body]).catch(() => ({ rows: [] }));
  if (same.length) return back("error=same");
  const banned = bannedReason(title, body, client, website);
  if (banned) return back(`error=banned&what=${encodeURIComponent(banned)}`);

  let photoUrl: string | null = null;
  const photo = form.get("photo");
  if (photo && typeof photo !== "string" && photo.size > 0) {
    if (photo.size > 8 * 1024 * 1024 || !/^image\/(jpeg|png|webp)$/i.test(photo.type)) return back("error=photo");
    if (r2Ready()) {
      const key = `paid/${paper.slug}/${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${photo.type.split("/")[1].replace("jpeg", "jpg")}`;
      await r2Put(key, new Uint8Array(await photo.arrayBuffer()), photo.type);
      photoUrl = r2Url(key);
    }
  }

  await ensurePaidTable();
  await pool.query(
    `INSERT INTO paid_orders (site_slug, product, title, body, business, website, name, email, photo_url, cents, status, paid_at, auto_publish_at, report_at, source_info)
     VALUES ($1,'press_release',$2,$3,$4,$5,$6,$7,$8,0,'paid',now(),now() + interval '30 minutes',now() + interval '24 hours',$9)`,
    [paper.slug, title, body, client, website || null, ag.agency, ag.email, photoUrl, `agency:${ag.id}`]
  );
  return back(`sent=${encodeURIComponent(paper.name)}`);
}
