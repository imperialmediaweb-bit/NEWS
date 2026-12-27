/** What a reel says: picks the story, writes the narration, and checks it against the article. */
export type ReelLine = { say: string; mark?: string; photo: string; photo2?: string };
export type ReelScript = { cover: string; lines: ReelLine[]; description: string };
export type Story = { id: number; title: string; summary: string | null; content: string; category: string; slug: string };

export const plain = (html: string) => html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&#x27;|&rsquo;/g, "'").replace(/\s+/g, " ").trim();

/** Which model answered last and what the others said; shown in the admin API. */
export const modelNote = { used: "", failed: "", last: "" };

/** The newest small model this account can use, so a retired one never stops the videos. */
let newest: { at: number; id: string } | null = null;
async function writerModel(key: string): Promise<string> {
  if (process.env.REEL_MODEL) return process.env.REEL_MODEL;
  if (newest && Date.now() - newest.at < 86400000) return newest.id;
  const d = await fetch("https://api.openai.com/v1/models", { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15000) }).then((x) => (x.ok ? x.json() : null)).catch(() => null);
  const ver = (id: string) => Number(id.match(/^gpt-(\d+(?:\.\d+)?)-mini$/)?.[1] || 0);
  const id = ((d?.data || []) as { id: string }[]).map((m) => m.id).filter((m) => ver(m) > 5).sort((a, b) => ver(b) - ver(a))[0];
  if (!id) return "gpt-4o-mini";
  newest = { at: Date.now(), id };
  return id;
}

export async function askJson<T>(prompt: string, maxTokens = 4000): Promise<T> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("OPENAI_API_KEY not set");
  let last = "";
  for (const model of Array.from(new Set([await writerModel(key), "gpt-4o-mini"]))) {
    try {
      const r = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST", signal: AbortSignal.timeout(90000), headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({ model, response_format: { type: "json_object" }, messages: [{ role: "user", content: prompt }], ...(/^(gpt-[5-9]|o[0-9])/.test(model) ? { max_completion_tokens: maxTokens + 4000, reasoning_effort: "low" } : { max_tokens: maxTokens, temperature: 0.4 }) }),
      });
      if (!r.ok) throw new Error(`${model} ${r.status} ${(await r.text()).slice(0, 160)}`);
      const out = JSON.parse((await r.json())?.choices?.[0]?.message?.content || "") as T;
      modelNote.used = model;
      return out;
    } catch (e) { last = modelNote.failed = `${model}: ${String(e).slice(0, 220)}`; console.error("[reels] model", model, last); }
  }
  throw new Error(last);
}

/** Best stories first; an empty list when nothing deserves a video. */
export async function pickStories(paper: string, state: string, stories: Story[]): Promise<number[]> {
  const j = await askJson<{ best?: number[] }>(`You choose stories for short vertical videos on the Facebook page of ${paper}, a local news site in ${state}.
Pick 3 to 5, best first, that would make a stranger in ${state} stop scrolling and comment or share: odd or funny local events, animals, severe weather people must prepare for, money (home prices, insurance, bills, taxes, store closings), space, travel, big community moments, uplifting stories.
Never pick: deaths, shootings, sexual or domestic violence, anything about a minor who is a victim or suspect, people only accused of a crime, lawsuits, partisan politics, medical advice, plain game results, ads or guides, events that have already ended, or stories whose title makes no sense.
The video uses generic stock photos, so skip stories that only work with a photo of one named person.
Stories:
${stories.map((s) => `${s.id}: ${s.title} - ${(s.summary || "").slice(0, 220)}`).join("\n")}
Answer as JSON: {"best":[ids]}. Everyday local stories are fine when nothing is spectacular. Use an empty list only when every story is on the never list.`, 1500);
  const known = new Set(stories.map((s) => s.id));
  return (j.best || []).map(Number).filter((x) => known.has(x)).slice(0, 5);
}

/** One sentence per caption: a line with several sentences becomes several lines. */
const split = (lines: ReelLine[]): ReelLine[] => lines.flatMap((l) => (l.say.match(/.+?(?:[.!?]["”']?(?=\s+["“]?[A-Z])|$)/g) || [l.say]).map((x) => x.trim()).filter(Boolean)
  .reduce<string[]>((a, x) => { const i = a.length - 1; if (i >= 0 && (/\b(?:St|Dr|Mr|Mrs|Ms|Ft|Mt|Jr|Sr|Lt|Sgt|Gov|Sen|Rep|No|[A-Z])\.$/.test(a[i]) || x.length < 18)) a[i] += " " + x; else a.push(x); return a; }, [])
  .map((say) => ({ say, photo: l.photo, photo2: l.photo2, mark: l.mark && say.includes(l.mark) ? l.mark : undefined })));

const nums = (t: string) => (t.replace(/(\d),(?=\d{3})/g, "$1").match(/\d+(?:\.\d+)?/g) || []);
const MONTH = /^(January|February|March|April|August|September|October|November|December)$/;
const NUMBER_WORDS = /\b(eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|half|double|triple)\b/gi;

/** Mistakes that code can see: figures and names that the article does not contain, wrong length. */
export function problemsOf(s: ReelScript, article: string): string[] {
  const out: string[] = [], said = s.lines.map((l) => l.say).join(" "), all = `${s.cover} ${said} ${s.description}`, have = new Set(nums(article)), low = article.toLowerCase();
  if (!s.cover || s.cover.length > 34) out.push("cover must be 2 to 5 short words, at most 34 characters");
  if (s.lines.length < 4 || s.lines.length > 7) out.push(`there are ${s.lines.length} lines; use 5 or 6, each one short sentence`);
  const words = said.split(/\s+/).length;
  if (words < 35 || words > 66) out.push(`the narration has ${words} words; use 45 to 60`);
  for (const l of s.lines) if (l.say.length > 125) out.push(`this line has ${l.say.split(" ").length} words, cut it to 14 or fewer: "${l.say}"`);
  for (const n of nums(all)) if (!have.has(n)) out.push(`the number ${n} is not in the article`);
  if (nums(said).length > 5) out.push(`the narration has ${nums(said).length} figures (${nums(said).join(", ")}); keep at most 3 of them, a date counts too, and tell the rest in words without figures`);
  for (const w of all.match(NUMBER_WORDS) || []) if (!low.includes(w.toLowerCase())) out.push(`"${w}" is not in the article; write figures as the article does`);
  for (const l of [...s.lines.map((x) => x.say), s.description]) for (const m of l.match(/(?<![.!?"“”:]\s)(?<=\s)[A-Z][a-z]{2,}/g) || []) if (!low.includes(m.toLowerCase()) && !(MONTH.test(m) && low.includes(m.slice(0, 3).toLowerCase() + "."))) out.push(`the name "${m}" is not in the article`);
  if (/\b(today|yesterday|tomorrow|tonight|this morning|breaking)\b/i.test(all.replace(/"[^"]*"|“[^”]*”/g, ""))) out.push("no today, yesterday, tomorrow, tonight or breaking");
  if (/recent date|this initiative|this project aims|stay tuned|in conclusion/i.test(all)) out.push("empty filler such as \"on a recent date\" or \"this initiative\"; say something concrete or drop the line");
  if (/[—–]|#/.test(all)) out.push("no dashes or hashtags");
  return Array.from(new Set(out));
}

export async function writeScript(paper: string, state: string, a: Story): Promise<ReelScript> {
  const article = `${a.title}\n${plain(a.content)}`.slice(0, 7000);
  let fix = "";
  for (let i = 0; i < 5; i++) {
    const s = await askJson<ReelScript>(`Write the narration of a 20 to 25 second vertical news video for ${paper} (${state}).
Use only facts in the article below. Do not add, guess, round, or strengthen anything. If the article credits a news outlet, agency or person for the report, one line must say so ("according to ...").
Style: how a friendly local reporter talks. Each line is exactly one spoken sentence of 6 to 14 words, never two sentences. Leave out details that are not needed. The first line says what happened, where, and why it is surprising or matters. No hype, no greeting, no "in conclusion", no dashes. Give the most striking detail of the story, then what it means for people who live there; do not read out a press release. Every line must add a new fact. Write figures with digits, and use at most 3 figures in the whole video: viewers cannot follow more. Write months in full. When the article joins town names with a dash, write them with "and" or keep only the best known one. Name the day or date only as the article does. Tell only the most interesting part, so viewers want to read the rest; never hide or tease a fact in a misleading way. Do not write a closing line or ask for likes, shares or comments: "read the full story" is added after your last line.
"cover": 2 to 5 words shown big on the first picture, accurate, natural English a person would say out loud that names the subject of the news (for example "Home Prices Are Falling", "Therapy Dogs at the Airport"), not misleading.
"mark": 1 to 3 consecutive words copied exactly from the same line, to be highlighted.
"photo": a 2 to 4 word search for a stock photo that fits that line: the actual thing or place the news is about as it looks in an American town (for a therapy dog in an airport: "golden retriever vest", "airport terminal window"), no children, never a named person, company or brand, no paperwork, charts or text. For a line that quotes or names a person, choose an object, animal or place instead of people. Make the searches different from each other.
"photo2": a broader backup search of 1 or 2 words for something every photo library has, such as "dog", "airport", "house".
"description": for the post, one sentence about the news and then one easy question to readers about their own experience; no hashtags, no links.
JSON: {"cover":"","lines":[{"say":"","mark":"","photo":"","photo2":""}],"description":""} with 5 or 6 lines, 45 to 60 words in total.
${fix}
ARTICLE:
${article}`);
    s.lines = split((s.lines || []).filter((l) => l?.say && l?.photo).map((l) => ({ say: String(l.say).trim(), mark: l.mark && l.say.includes(l.mark) ? l.mark : undefined, photo: String(l.photo).slice(0, 60), photo2: l.photo2 ? String(l.photo2).slice(0, 40) : undefined })));
    s.cover = String(s.cover || "").trim(); s.description = String(s.description || "").trim();
    const tidy = (t: string) => t.replace(/\s+[—–]\s+/g, ", ").replace(/[—–]/g, "-");
    s.cover = tidy(s.cover); s.description = tidy(s.description);
    s.lines = s.lines.map((l) => ({ ...l, say: tidy(l.say), mark: l.mark && tidy(l.mark) }));
    let bad = problemsOf(s, article);
    if (!bad.length) {
      // every sentence is checked by itself, with the passage it rests on; only a clear "no" with a reason counts
      const said = [s.cover, ...s.lines.map((l) => l.say), s.description.replace(/[^.!?]*\?\s*$/, "").trim() || s.description];
      const v = await askJson<{ checks?: { n?: number; passage?: string; ok?: boolean; problem?: string }[] }>(`Fact check a short news video against the article. For each numbered sentence, copy the passage of the article it rests on, then decide.
ok = true when the article says the same thing, also in other words, shortened, or with some details left out. Sentences follow each other, so "he" or "the plan" refers to the sentence before.
ok = false only when the sentence states something the article does not say, contradicts it, makes it stronger or more certain, credits the wrong person or source, presents a plan or forecast as a fact, or would leave viewers with a wrong idea. Sentence 1 is a short headline of 2 to 5 words, so missing details are fine; it is not ok only when it is false, not natural English (like "Florida Home Drops"), or does not name the subject at all (like "Holiday Travel Relief"). "Therapy Dogs at the Airport" is a good one. Then say in "problem" exactly what is wrong and what the article says instead.
JSON: {"checks":[{"n":1,"passage":"","ok":true,"problem":""}]}, one entry for every sentence.
SENTENCES:
${said.map((t, n) => `${n + 1}. ${t}`).join("\n")}
ARTICLE:
${article}`, 3500);
      if ((v.checks || []).length < said.length) bad = ["the fact check was incomplete"];
      else bad = v.checks!.filter((c) => c.ok !== true).map((c) => `"${said[Number(c.n) - 1] || ""}": ${c.problem || "not supported by the article"}`);
    }
    if (!bad.length) return { ...s, lines: [...s.lines, { say: `Read the full story on ${paper}. The link is in the description.`, mark: "full story", photo: s.lines[0].photo2 || s.lines[0].photo }] };
    fix = `Your last version was rejected. Fix all of this:\n- ${bad.slice(0, 10).join("\n- ")}\nLast version: ${JSON.stringify(s)}`;
  }
  throw new Error(`script rejected: ${fix.slice(0, 300)}`);
}
