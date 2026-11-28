import { NextRequest, NextResponse } from "next/server";
import { getSiteByDomain } from "@/config/sites";
import { llmJson } from "@/lib/llm-json";

/**
 * Writing help on the paid forms (sponsored story, press release, obituary).
 * Uses ONLY what the customer typed: no invented facts, names, numbers,
 * awards or quotes. The customer sees and edits the text before paying.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const hits = new Map<string, number[]>();

export async function POST(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  if (!site) return NextResponse.json({ error: "Unknown site" }, { status: 400 });
  const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  const now = Date.now(), arr = (hits.get(ip) || []).filter((t) => now - t < 3600000);
  if (arr.length >= 15) return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 });
  arr.push(now); hits.set(ip, arr);
  const b = (await req.json().catch(() => ({}))) as Record<string, string>;
  if (b.mode === "check") return check(site.name, b);
  const facts = Object.entries(b).filter(([k, v]) => k !== "product" && typeof v === "string" && v.trim()).map(([k, v]) => `${k}: ${String(v).slice(0, 2500)}`).join("\n");
  if (facts.length < 40) return NextResponse.json({ error: "Write a few details first." }, { status: 400 });
  const kind = b.product === "obituary" ? "an obituary" : b.product === "press_release" ? "a press release" : "a sponsored news-style story";
  const style = b.product === "obituary"
    ? `Warm, dignified, plain American English. Third person. Structure: who they were and when/where they died (only as given), their life (only as given), family (only as given), service details (only as given). No cause of death unless given. No religious language unless given.`
    : b.product === "press_release"
    ? `Standard press release: dateline "${(b.city || site.city || "").toUpperCase()}, ${site.stateAbbr}" then the news, then details, then "About ${b.business || "the company"}" and the media contact if given. Factual, no hype.`
    : `Local news style, third person, factual and friendly. Lead with what is new, then details, then how readers can visit or take part. No hype words like "best" unless the customer wrote them.`;
  const out = await llmJson<{ title: string; body: string }>(`You help a customer of ${site.name}, a ${site.state} news site, write ${kind}.
STRICT: use ONLY the facts below. Do not invent names, dates, numbers, prices, quotes, awards, relatives, places or achievements. If something is missing, leave it out. Never add a quote that is not in the facts.
${style}
Return JSON {"title": "headline, max 100 characters", "body": "the text, 3-6 short paragraphs separated by blank lines, 150-450 words"}.
FACTS FROM THE CUSTOMER:
${facts}`, 1800).catch(() => null);
  if (!out?.body) return NextResponse.json({ error: "The writing assistant is busy. Please try again in a minute." }, { status: 503 });
  return NextResponse.json({ title: String(out.title || "").slice(0, 160), body: String(out.body).slice(0, 6000) });
}

/** "Check my text": proofreading and, for law firms, attorney-advertising risks. Suggestions only. */
async function check(siteName: string, b: Record<string, string>) {
  const title = String(b.current_headline || "").slice(0, 200), text = String(b.current_text || "").slice(0, 6000);
  if (text.trim().length < 80) return NextResponse.json({ error: "Write or generate the text first." }, { status: 400 });
  const law = /\b(attorney|attorneys|law firm|lawyer|lawyers|esq\.?|legal services|counsel)\b/i.test(`${title} ${text} ${b.business || ""}`);
  const out = await llmJson<{ notes: string[] }>(`You check ${b.product === "obituary" ? "an obituary" : "a press release"} before it is published on ${siteName}. Give short, concrete suggestions in plain English, at most 8, each one sentence. Check:
- spelling, grammar and typos (quote the wrong word and give the fix);
- headline: clear, under 100 characters, says what is new;
- missing basics: who, what, when, where; a dateline; a way to contact the company;
- hype words with nothing to back them ("best", "leading", "#1") and claims that could mislead readers.${law ? `
This is from a LAW FIRM. Also flag what US state bar advertising rules usually object to: guarantees or predictions of results ("we always win", "you will get compensation"), past results without a note that they don't guarantee future results, "specialist"/"expert"/"certified" without naming the certifying body, comparisons with other lawyers that can't be verified, client testimonials without a disclaimer. (We add the "Attorney Advertising" label ourselves.)` : ""}
Never invent facts. If the text is fine, return one note saying it is ready.
Return JSON {"notes": ["..."]}.
HEADLINE: ${title}
TEXT:
${text}`, 900).catch(() => null);
  if (!out?.notes?.length) return NextResponse.json({ error: "The checker is busy. Please try again in a minute." }, { status: 503 });
  return NextResponse.json({ notes: out.notes.slice(0, 8).map((n) => String(n).slice(0, 300)), law });
}
