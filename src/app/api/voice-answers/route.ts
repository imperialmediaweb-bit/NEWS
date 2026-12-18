import { NextRequest, NextResponse } from "next/server";
import { llmJson } from "@/lib/llm-json";

/**
 * "Answer by voice" for the owner stories: the owner talks for a few minutes,
 * Groq Whisper transcribes it, and the words are sorted under the form's
 * questions. Only the owner's own words: light clean-up of filler words and
 * grammar, nothing added. The owner then reads and edits every field.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 120;
const hits = new Map<string, number[]>();

export async function POST(req: NextRequest) {
  if (!process.env.GROQ_API_KEY) return NextResponse.json({ error: "Voice answers are not available right now." }, { status: 503 });
  const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  const now = Date.now(), arr = (hits.get(ip) || []).filter((t) => now - t < 3600000);
  if (arr.length >= 8) return NextResponse.json({ error: "Too many recordings. Try again later." }, { status: 429 });
  arr.push(now); hits.set(ip, arr);
  const f = await req.formData().catch(() => null);
  const audio = f?.get("audio");
  if (!(audio instanceof Blob) || audio.size < 2000) return NextResponse.json({ error: "We didn't hear anything. Try again." }, { status: 400 });
  if (audio.size > 15e6) return NextResponse.json({ error: "That recording is too long. Keep it under 5 minutes." }, { status: 400 });
  let questions: Array<{ k: string; q: string }> = [];
  try { questions = (JSON.parse(String(f?.get("questions") || "[]")) as Array<{ k: string; q: string }>).slice(0, 12).map((x) => ({ k: String(x.k).slice(0, 20), q: String(x.q).slice(0, 160) })); } catch { /* */ }
  if (!questions.length) return NextResponse.json({ error: "Bad request" }, { status: 400 });

  const fd = new FormData();
  fd.append("file", audio, "answer.webm");
  fd.append("model", process.env.WHISPER_MODEL || "whisper-large-v3-turbo");
  fd.append("language", "en");
  fd.append("response_format", "json");
  const tr = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` }, body: fd, signal: AbortSignal.timeout(90000) }).catch(() => null);
  const tj = (await tr?.json().catch(() => null)) as { text?: string } | null;
  const text = String(tj?.text || "").trim();
  if (!tr?.ok || text.length < 20) return NextResponse.json({ error: "We couldn't make out the recording. Try again somewhere quieter." }, { status: 422 });

  const out = await llmJson<Record<string, string>>(`A business owner answered interview questions out loud. Below is the transcript.
Sort what they said under the questions. Use ONLY their own words and facts: remove filler words (um, like, you know), fix grammar lightly, write in the first person as they spoke. Never add facts, numbers, names or claims they did not say. If they did not answer a question, use "".
Return JSON with exactly these keys: ${questions.map((q) => `"${q.k}" (${q.q})`).join(", ")}. Each value at most 850 characters.
TRANSCRIPT:
${text.slice(0, 12000)}`, 2500).catch(() => null);
  const answers: Record<string, string> = {};
  for (const q of questions) answers[q.k] = String(out?.[q.k] || "").trim().slice(0, 900);
  return NextResponse.json({ answers, transcript: text.slice(0, 12000) });
}
