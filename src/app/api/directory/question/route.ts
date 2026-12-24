import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import pool from "@/lib/db";
import { getSiteByDomain } from "@/config/sites";
import { Resend } from "resend";
import { qaSchema, qaSig } from "@/lib/business-qa";
import { sendCustomer, customerEmail } from "@/lib/customer-email";

/** Ask a listed business a public question; the owner gets it by email and answers from a signed link. */
export const dynamic = "force-dynamic";
const clean = (v: unknown, max: number) => String(v ?? "").replace(/\u0000/g, "").trim().slice(0, max);

export async function POST(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  if (!site) return NextResponse.json({ error: "Unknown site" }, { status: 400 });
  const b = await req.json().catch(() => ({}));
  if (clean(b.company_url, 10)) return NextResponse.json({ ok: true }); // honeypot
  const id = Number(b.business_id), question = clean(b.question, 300), name = clean(b.name, 80), email = clean(b.email, 200);
  if (!id || question.length < 10) return NextResponse.json({ error: "Please write your question (at least a few words)." }, { status: 400 });
  if (/https?:|www\.|<[a-z]/i.test(question)) return NextResponse.json({ error: "Please leave links out of the question." }, { status: 400 });
  if (!name || !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) return NextResponse.json({ error: "Please give your name and email (the email is not shown)." }, { status: 400 });
  await qaSchema();
  const { rows: bz } = await pool.query(`SELECT id, name, slug, owner_email FROM businesses WHERE id = $1 AND site_slug = $2 AND status = 'active'`, [id, site.slug]);
  const biz = bz[0];
  if (!biz) return NextResponse.json({ error: "Business not found." }, { status: 404 });
  const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const ipHash = crypto.createHash("sha256").update(`${ip}:${process.env.CRON_SECRET || ""}`).digest("hex").slice(0, 32);
  const { rows: rc } = await pool.query(`SELECT count(*)::int n FROM business_questions WHERE ip_hash = $1 AND created_at > now() - interval '1 day'`, [ipHash]);
  if (rc[0].n >= 5) return NextResponse.json({ error: "You have asked several questions today; please try again tomorrow." }, { status: 429 });
  const { rows } = await pool.query(`INSERT INTO business_questions (business_id, question, asker, email, ip_hash) VALUES ($1,$2,$3,$4,$5) RETURNING id`, [id, question, name, email, ipHash]);
  const qid = rows[0].id as number;
  if (biz.owner_email && process.env.RESEND_API_KEY) {
    const e = (x: string) => x.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);
    await sendCustomer(new Resend(process.env.RESEND_API_KEY), site.name, {
      to: biz.owner_email, subject: `A customer asked ${biz.name} a question`,
      html: customerEmail({ site: site.name, domain: site.domain, accent: site.accent, title: "New question on your listing",
        intro: `<p>Someone asked on your ${e(site.name)} listing:</p><p style="font-size:18px"><b>“${e(question)}”</b></p><p>Your answer is published under the question on your page, where future customers and search engines see it. Unanswered questions stay hidden.</p>`,
        button: { label: "Answer it ›", href: `https://${site.domain}/directory/answer?q=${qid}&s=${qaSig(qid)}` } }),
    }).catch(() => null);
  }
  return NextResponse.json({ ok: true, owner: !!biz.owner_email });
}
