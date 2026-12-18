import { NextRequest, NextResponse } from "next/server";
import { getSiteByDomain } from "@/config/sites";
import { getBusiness } from "@/lib/directory";
import { llmJson } from "@/lib/llm-json";
import pool from "@/lib/db";
import { siteSchema } from "@/lib/business-site";
import { bizFacts } from "@/lib/biz-facts";

/**
 * "Ask AI about this business": answers a reader's question from the listing
 * itself (hours, address, phone, website, description, category) and its
 * verified reviews. Never guesses: when the data doesn't say, it says so and
 * points to the phone number or website. Rate-limited per IP.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 30;
const hits = new Map<string, number[]>();

export async function POST(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  if (!site) return NextResponse.json({ error: "Unknown site" }, { status: 400 });
  const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  const now = Date.now(), arr = (hits.get(ip) || []).filter((t) => now - t < 3600000);
  if (arr.length >= 30) return NextResponse.json({ error: "Too many questions. Try again later." }, { status: 429 });
  arr.push(now); hits.set(ip, arr);
  const b0 = (await req.json().catch(() => ({}))) as { slug?: string; q?: string };
  const q = String(b0.q || "").trim().slice(0, 300);
  if (q.length < 3) return NextResponse.json({ error: "Ask a question." }, { status: 400 });
  const b = await getBusiness(site.slug, String(b0.slug || ""));
  if (!b) return NextResponse.json({ error: "Business not found." }, { status: 404 });
  const { facts } = await bizFacts(site, b);
  const out = await llmJson<{ answer: string }>(
    `You answer a reader's question about one local business on ${site.name}.
Use ONLY the FACTS. If the facts don't answer it (prices, services not listed, parking, menus, appointments...), say plainly that the listing doesn't say and suggest calling${b.phone ? ` ${b.phone}` : ""}${b.website ? " or checking their website" : ""}. Never guess, never invent services, prices or policies. Reviews are opinions: say "readers say" when you use them.
Answer in 1-3 short sentences, friendly, American English. Return JSON {"answer": "..."}.
FACTS:
${facts}
QUESTION: ${q}`, 400).catch(() => null);
  if (!out?.answer) return NextResponse.json({ error: "The assistant is busy. Please try again." }, { status: 503 });
  // the owner sees what customers ask (and what the listing couldn't answer)
  const answered = !/doesn'?t say|does not say|not listed|isn'?t listed|don'?t have that|no information/i.test(out.answer);
  await siteSchema().then(() => pool.query(`INSERT INTO business_ai_questions (business_id, q, answered) VALUES ($1, $2, $3)`, [b.id, q, answered])).catch(() => null);
  return NextResponse.json({ answer: String(out.answer).slice(0, 700), unanswered: !answered });
}
