import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import pool from "@/lib/db";
import { getSiteByDomain } from "@/config/sites";
import { catBySlug } from "@/lib/directory-categories";
import { rcSchema, rcPhase, RC_YEAR, ipHashOf } from "@/lib/readers-choice";
import { Resend } from "resend";

/** A Readers' Choice vote: stored unconfirmed, counted when the emailed link is clicked. */
export const dynamic = "force-dynamic";
const recent = new Map<string, number[]>();

export async function POST(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  if (!site) return NextResponse.json({ error: "Unknown site" }, { status: 400 });
  if (rcPhase() !== "open") return NextResponse.json({ error: "Voting is not open." }, { status: 400 });
  const b = (await req.json().catch(() => ({}))) as Record<string, string>;
  if (b.website) return NextResponse.json({ ok: true }); // honeypot
  const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  const now = Date.now(), arr = (recent.get(ip) || []).filter((t) => now - t < 3600000);
  if (arr.length >= 15) return NextResponse.json({ error: "Too many votes from here. Try again later." }, { status: 429 });
  arr.push(now); recent.set(ip, arr);
  const email = String(b.email || "").trim().toLowerCase().slice(0, 200);
  const city = String(b.city || "").slice(0, 80), category = String(b.category || "").slice(0, 60), slug = String(b.slug || "").slice(0, 200);
  if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) return NextResponse.json({ error: "Please give a valid email; we send you a link to confirm your vote." }, { status: 400 });
  if (!catBySlug(category)) return NextResponse.json({ error: "Unknown category." }, { status: 400 });
  await rcSchema();
  const { rows: biz } = await pool.query(`SELECT id, name, city FROM businesses WHERE site_slug = $1 AND slug = $2 AND city_slug = $3 AND category = $4 AND status = 'active'`, [site.slug, slug, city, category]);
  if (!biz[0]) return NextResponse.json({ error: "Business not found in this category." }, { status: 404 });
  const ipHash = ipHashOf(ip);
  // the same connection voting again and again for one business is not readers' choice
  const { rows: same } = await pool.query(`SELECT COUNT(*)::int n FROM rc_votes WHERE year = $1 AND business_id = $2 AND ip_hash = $3 AND created_at > now() - interval '24 hours'`, [RC_YEAR, biz[0].id, ipHash]);
  if ((same[0]?.n || 0) >= 3) return NextResponse.json({ error: "Several votes for this business already came from this connection today." }, { status: 429 });
  const token = crypto.randomBytes(24).toString("hex");
  const { rows } = await pool.query(
    `INSERT INTO rc_votes (year, site_slug, city_slug, category, business_id, email, token, ip_hash) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     ON CONFLICT (year, site_slug, city_slug, category, email) DO UPDATE SET business_id = EXCLUDED.business_id, token = EXCLUDED.token, ip_hash = EXCLUDED.ip_hash, created_at = now()
       WHERE NOT rc_votes.verified
     RETURNING id`, [RC_YEAR, site.slug, city, category, biz[0].id, email, token, ipHash]);
  if (!rows[0]) return NextResponse.json({ error: "You have already voted in this category. One vote per person." }, { status: 409 });
  if (!process.env.RESEND_API_KEY) return NextResponse.json({ error: "Voting is not available right now." }, { status: 503 });
  const cat = catBySlug(category)!;
  const link = `https://${site.domain}/api/readers-choice/confirm?t=${token}`;
  const e = (x: string) => x.replace(/[<>&"]/g, "");
  const { customerEmail, sendCustomer } = await import("@/lib/customer-email");
  await sendCustomer(new Resend(process.env.RESEND_API_KEY), site.name, {
    to: email,
    subject: `Confirm your vote: ${biz[0].name}, Readers' Choice ${RC_YEAR}`.slice(0, 150),
    html: customerEmail({
      site: site.name, domain: site.domain, accent: site.accent,
      title: "Confirm your vote",
      intro: `<p>Thanks for voting in the ${e(site.name)} Readers' Choice ${RC_YEAR}.</p><p>Your vote: <b>${e(biz[0].name)}</b> for best ${e(cat.name.toLowerCase())} in ${e(biz[0].city)}. It counts once you confirm it.</p>`,
      button: { label: "Confirm my vote", href: link },
      body: `<p style="font-size:14px;color:#6b7280">One vote per person in each category. If you didn't vote, ignore this email and nothing is counted.</p>`,
    }),
  }).catch(() => null);
  return NextResponse.json({ ok: true });
}
