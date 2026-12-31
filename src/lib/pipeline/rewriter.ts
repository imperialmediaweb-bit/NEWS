import { isOrdinaryWord, sameWordOtherForm } from "./ordinary-words";
import { SITUATION_FIELD, isSituation, situationBox, situationProblems } from "./situation";
import { stateBodyTitle } from "@/lib/pipeline/state-bodies";
import pool from "@/lib/db";

export interface RewriteResult {
  title: string;
  summary: string;
  content: string;
  suggestedImageQuery: string;
  /** The site section the story belongs in, when the model was asked. */
  section?: string;
  /** False when the story has no real connection to the site's state. */
  aboutState?: boolean;
  /** The source is an opinion piece (asked only when the caller wants to know) */
  isOpinion?: boolean;
  /** Raw answers for the "What we know so far" box, when the story is that kind */
  situation?: unknown;
}

/** Sections a story can be filed under; they match the site menu. */
export const SECTIONS = ["politics", "business", "sports", "life", "local-news"] as const;

type LLMProvider = "deepseek" | "gemini" | "openai" | "anthropic" | "xai" | "groq";

// Round-robin counter stored in memory (resets on deploy, which is fine)
let rotationIndex = 0;

const PROVIDER_ORDER: LLMProvider[] = ["deepseek", "gemini", "openai", "anthropic", "xai", "groq"];

async function getConfig(key: string, fallback: string): Promise<string> {
  try {
    const { rows } = await pool.query(
      "SELECT value FROM pipeline_config WHERE key = $1",
      [key]
    );
    return rows[0]?.value || fallback;
  } catch {
    return fallback;
  }
}

/**
 * Get the next provider based on the configured strategy.
 * - "rotation": round-robin Gemini → OpenAI → Claude
 * - "cheapest": always Gemini (cheapest), others as fallback
 * - "gemini" / "openai" / "anthropic": single provider with fallback chain
 */
async function getProviderChain(): Promise<LLMProvider[]> {
  const strategy = await getConfig("llm_provider", "rotation");

  // An explicit chain: "openai,anthropic,gemini". Worth having because the
  // single-provider form always falls back in the same fixed order, so a
  // provider whose key has been revoked stays wedged in the middle of the
  // chain, costing a failed round trip on every article until someone
  // notices. Naming the order lets a dead provider be moved to the back
  // without a deploy.
  if (strategy.includes(",")) {
    const named = strategy
      .split(",")
      .map((s) => s.trim() as LLMProvider)
      .filter((p) => PROVIDER_ORDER.includes(p));
    if (named.length > 0) {
      // Anything not named still goes on the end: a chain that silently
      // excluded a working provider would be worse than a slow one.
      return [...named, ...PROVIDER_ORDER.filter((p) => !named.includes(p))];
    }
  }

  if (strategy === "rotation") {
    const idx = rotationIndex % PROVIDER_ORDER.length;
    rotationIndex++;
    // Start from current rotation position, then try others
    const chain: LLMProvider[] = [];
    for (let i = 0; i < PROVIDER_ORDER.length; i++) {
      chain.push(PROVIDER_ORDER[(idx + i) % PROVIDER_ORDER.length]);
    }
    return chain;
  }

  if (strategy === "cheapest") {
    return ["gemini", "openai", "anthropic"];
  }

  // Single provider with fallback to others
  const primary = strategy as LLMProvider;
  const fallbacks = PROVIDER_ORDER.filter((p) => p !== primary);
  return [primary, ...fallbacks];
}

function buildNewsPrompt(
  siteName: string,
  state: string,
  city: string,
  title: string,
  description: string,
  sourceUrl: string,
  category: string
): string {
  return `You are a reporter writing a short news item for ${siteName}, a local news site serving ${city}, ${state}.

You did not witness this story and you have not interviewed anyone. All you have is the research material at the end of this prompt. Your job is to report accurately what that material says, credit where it came from, and stop.

THE ONE RULE THAT OVERRIDES EVERYTHING ELSE:
Write nothing you were not told. If the material does not contain a detail, that detail does not go in the article. Not a quote, not a date, not a figure, not a job title, not a hometown, not a motive, not a reaction, not a "what happens next". A short article that is entirely true is the goal; a long article containing invented detail is a failure, no matter how well it reads.

LENGTH — proportional to what you actually know:
- Thin material (a headline and a line or two): 150-250 words. This is normal and correct. Do not pad.
- Substantial material (several paragraphs of detail): up to 600 words.
- Never stretch. If you find yourself adding background, context or speculation to reach a length, you have already gone wrong.

ATTRIBUTION — never invent a source:
- Do NOT write that officials confirmed, a spokesperson said, sources familiar with the matter reported, records show, data indicates or a study found ANYTHING unless the research material says so. Attributing a statement to a real organisation that never made it is the most serious error you can commit here.
- Carry over an attribution only when the material contains it.
- Where the material gives no source, state the fact plainly or write "reportedly".
- Never invent a quotation. Never place words in quotation marks that are not in the material verbatim.
- Do not add attributions to sound authoritative. A sentence that sounds journalistic and is untrue is worse than a plain one.

PEOPLE — the person written about will read this:
- Never invent biography: when someone started something, what their coaches or colleagues thought of them, where they are from, what they have decided, what they plan next.
- Never describe someone's talent, character, motives or feelings unless the material does.
- Never describe a private individual as an inspiration, a symbol or an example for others. That is commentary, and it is the kind that gets a correction request.
- Ordinary people who appear in a news story did not ask to be written about. Give them only what the material gives them.

LOCAL ANGLE — only where one genuinely exists:
- If the story has no connection to ${city} or ${state}, do not manufacture one.
- Do not claim local reaction, local impact or local interest that you were not told about.

ORIGINALITY:
- Use your own sentences; do not copy phrasing from the material.
- Originality means how you write it, not adding things that were not there.

LEGAL SAFETY (mandatory):
- NEVER accuse anyone of a crime — use "alleged", "accused of", "suspected of", "charged with"
- NEVER say someone is "guilty" — only a court decides. Use "convicted of" only after a conviction
- NEVER publish home addresses, phone numbers, medical details or other private information
- NEVER name minors involved in crimes or legal cases
- NEVER name sexual assault victims
- For ongoing investigations: "under investigation", "authorities are looking into"
- Never call a person a terrorist, murderer, thief or criminal unless convicted
- For lawsuits: "the lawsuit alleges", "according to the complaint" — not "they did X"
- For deaths: "died", not "was killed", unless officially ruled a homicide

FORMATTING:
- HTML using <h2>, <p>, <strong>, <em>, <ul>/<li>
- Do NOT include an <h1> — the title renders separately
- Subheadings only if the article is long enough to need them
- The headline must describe what happened, plainly. No hype, no superlatives the material does not support

RESEARCH MATERIAL — this is everything you know:
Topic: ${title}
Details: ${description}
Category: ${category}

Return ONLY a valid JSON object (no markdown code fences):
{
  "title": "a plain, accurate headline",
  "summary": "1-2 sentences under 160 characters, containing only what the material supports",
  "content": "the article body as HTML",
  "suggested_image_query": "2-4 words describing a GENERIC scene, never a specific person (e.g. 'courthouse exterior', 'track and field stadium', 'city council chamber'). Stock photography of a real named individual does not exist, so never request one."
}`;
}

/**
 * Strip invented attribution from an article that is already published.
 *
 * This is NOT a rewrite. The source material those articles were built from is
 * long gone; all that survives is the output the old prompt produced. Feeding
 * that back through the new prompt would not recover what was true — it would
 * only launder the same invented detail into cleaner prose.
 *
 * What can honestly be repaired is the specific harm: sentences that put words
 * into the mouth of a real organisation. "State athletic officials confirmed
 * the record" becomes "The record was reported" — the claim survives, unproven
 * as it always was, but we stop asserting that a named body said it.
 *
 * Everything else is left exactly as it stands, deliberately. An edit that
 * also tidies the prose would make it impossible to tell later which articles
 * were touched and why.
 */
export async function stripInventedAttribution(
  title: string,
  content: string
): Promise<{ content: string; changed: boolean }> {
  const prompt = `The HTML article below was produced by a system that was instructed to invent sourcing — to add phrases like "officials confirmed", "a spokesperson said", "sources familiar with the matter reported", "records show" and "studies show" so the writing would sound authoritative. Those attributions are fabricated. Nobody said those things.

Your single job is to remove that false sourcing. Nothing else.

DO:
- Delete or rephrase every clause that attributes a statement to someone who is not named with a specific, checkable identity. "Officials confirmed the bridge will reopen Monday" becomes "The bridge is expected to reopen Monday". "A spokesperson said the company is expanding" becomes "The company is reportedly expanding".
- Remove invented quotations — any quoted speech attributed to an unnamed official, spokesperson, coach, expert or source.
- Keep an attribution that names a specific identifiable body AND is plainly integral to the story (a court filing in a court report, a named police department in a crime report). If you are unsure, remove it.

DO NOT:
- Change any fact, figure, date, name or place.
- Add anything at all. Not a word of new information, context or framing.
- Improve, shorten, restructure or re-style the writing.
- Remove whole paragraphs. Edit the offending clause and leave the rest.

If the article contains no invented attribution, return it completely unchanged.

Return ONLY valid JSON, no markdown fences:
{
  "changed": true or false,
  "content": "the article HTML, edited only as described above"
}

HEADLINE: ${title}

ARTICLE HTML:
${content}`;

  const result = await callWithFallback(prompt);
  // callWithFallback returns the parsed object; the fields we need are content
  // and, where the model supplied it, changed.
  const out = result as unknown as { content?: string; changed?: boolean };
  if (!out.content || out.content.length < content.length * 0.4) {
    // A response that lost more than half the article is not an edit, it is a
    // failure. Keep the original rather than publish a mangled one.
    return { content, changed: false };
  }
  return { content: out.content, changed: out.changed !== false && out.content !== content };
}

/**
 * Rewrite an article from the original source, fetched fresh.
 *
 * This is the honest version of a repair. The published articles cannot be
 * fixed from their own text — whatever was invented in them cannot be
 * un-invented without something to check against. With the source article in
 * hand the model has real quotes from real named people and real institutions,
 * so it can write a properly sourced piece instead of manufacturing one.
 */
export async function rewriteFromSource(
  siteName: string,
  state: string,
  city: string,
  sourceText: string,
  publisher: string,
  sourceUrl: string,
  category: string,
  second?: { publisher: string; url: string } | null,
  askOpinion = false,
  /** What the fact check found wrong in the previous draft */
  mistakes: string[] = []
): Promise<RewriteResult> {
  // only stories that can carry the "What we know so far" box pay for the question
  const askSituation = isSituation(sourceText.slice(0, 1500));
  const prompt = `You are a reporter at ${siteName}, a local news site serving ${city}, ${state}.

${second
  ? `Below are two published articles about the same events: SOURCE 1 from ${publisher || "one outlet"} and SOURCE 2 from ${second.publisher}. Write your own news article covering those events for your readers, combining what both report. Where they disagree on a fact, give each version credited to its outlet, or leave it out.`
  : `Below is the full text of a published article from ${publisher || "another outlet"}. Write your own news article covering the same events, for your readers.`}

SOURCING — this is what makes the piece worth publishing:
- Every fact, name, figure, date and quotation must come from the source text below. Nothing else exists.
- Quote real people by name where the source quotes them by name, using their words verbatim inside quotation marks. Real quotes are the point; do not paraphrase a quote into your own words and leave it in quotation marks.
- Name the real institutions, agencies, companies and officials the source names, and attribute to them only what the source attributes to them.
- Copy every name of a person, organization, place and program EXACTLY as the source spells it, letter for letter, and IN FULL. Never correct, simplify or shorten a name: "Debus" stays "Debus" even if it looks unusual, and "Ohio Environmental Council Action Fund" stays all five words, never "Ohio Environmental Council". Job titles are copied as written too.
- NEVER write "officials confirmed", "a spokesperson said", "sources familiar with the matter" or any other unnamed attribution that is not in the source. If the source does not say who, write the fact plainly.
- Invent nothing. No extra context, no background you were not given, no speculation about what happens next, no local impact you were not told about.
- If the source contradicts itself or leaves something unclear, leave it out rather than resolving it yourself.

CREDIT:
- Where a fact clearly originates with the source outlet's own reporting, say so naturally: "${publisher} reported that ...". Credit is not a weakness; a piece that cites where it learned something is more credible, not less.${second ? `
- With two sources, credit each fact to the outlet that reported it (${publisher} or ${second.publisher}); a fact both report needs no credit.` : ""}

WRITING:
- Length follows the material: cover what the source covers, in 400-800 words. Do not pad and do not compress out substance.
- Your own sentences and your own structure. Do not copy phrasing from the source, except inside quotation marks where you are quoting someone.
- A plain, accurate headline describing what happened. No superlatives the facts do not support.
- Put the place in the headline when the source names it: the city, town or county where it happened (e.g. "Lubbock police arrest..." rather than "Police arrest..."). Use only a place the source gives.
- A body of the whole state keeps the state's name, never a city's: "${state} Supreme Court", "${state} attorney general", "${state} State Police", "${state} DNR". "[City] Supreme Court" or "[City] Governor" does not exist. The same for national bodies: "U.S. Supreme Court".
- Write the headline the way people search for the news: lead with the place and the main name (team, agency, company, person) and the plain fact. Where the source supports it, a reader-question form is fine ("What we know about...", "Why ... closed", "When ... reopens"), but never ask a question the article does not answer.
- The first paragraph answers who, what, where and when in one or two sentences, with the place and the day as the source states them, so a reader (or a search engine) gets the news from it alone.
- Dates of upcoming events: write the full date when the source gives it ("Friday, Dec. 18"). Never turn a day into "this weekend", "next week", "tomorrow" or "tonight" unless the source uses exactly those words; if the source gives only a weekday, keep only the weekday and do not guess which week. Readers come days after the story is written, so a wrong "this weekend" sends them a week early.
- Third person, straightforward news style.

SEARCH (so Google and AI assistants index and quote it, without looking written for them):
- Headline: at most 65 characters, the main search phrase first (the place and the main subject, e.g. "Savannah bars pull THC seltzers after federal ban").
- Summary: 140-155 characters, plain and specific, the kind a reader clicks; no clickbait, no question marks unless the article answers it.
- The main search phrase appears in the headline, the first paragraph and at most 2 subheadings; elsewhere use natural variations. Never repeat it mechanically.
- Body: 3-5 <h2> sections with short, distinct, descriptive subheadings (what a reader would look for), when the material supports that many; otherwise fewer.
- Never use filler: "in conclusion", "don't miss", "stay tuned", "it's worth noting", "it remains to be seen", "unforgettable", "in today's world", "a testament to", "nestled", "boasts", "vibrant", "bustling".
- Never claim first-hand experience: no "we visited", "we tried", "our reporter saw", "I".
- Money, health and legal stories: report what happened only; no advice, no promises, no "guaranteed".

LEGAL SAFETY (mandatory):
- "alleged", "accused of", "charged with" — never assert guilt; only a court decides
- No home addresses, phone numbers or medical details
- Do not name minors involved in crimes or legal cases, or sexual assault victims
- Ongoing investigations: "under investigation", "authorities are looking into"
- Deaths: "died" unless officially ruled a homicide

FORMATTING:
- HTML with <h2>, <p>, <strong>, <em>, <ul>/<li>. No <h1>.

Category: ${category}
Source URL: ${sourceUrl}${second ? `\nSecond source URL: ${second.url}` : ""}

SOURCE ARTICLE${second ? "S" : ""}:
${sourceText}

FILING:
- "section" is where the story belongs on the site, exactly one of: "politics" (government, elections, legislation, officials, courts on public policy), "business" (companies, jobs, the economy, energy, real estate, prices), "sports" (any sport at any level), "life" (food, arts, culture, events, holidays, travel, health and family features), "local-news" (crime, public safety, accidents, weather, schools, community news and anything else).
- "aboutState" is true only when the story is about ${state}: its places, people, institutions or events, or something that directly affects people in ${state}. A story about another country or another state with no ${state} connection is false.${askOpinion ? `
- "isOpinion" is true only when the source itself is an opinion piece: an editorial, a guest column, a letter to the editor or a commentary arguing what somebody should do. A news report that quotes people's opinions is false.` : ""}

${mistakes.length ? `YOUR PREVIOUS DRAFT WAS REJECTED. These were not in the source, or were changed:
${mistakes.map((m) => `- ${m}`).join("\n")}
Write it again without them. Copy names and quotations letter for letter; when unsure, leave the detail out.

` : ""}Return ONLY valid JSON, no markdown fences:
{
  "title": "a plain, accurate headline of at most 65 characters, place and subject first",
  "summary": "140-155 characters",
  "content": "the article body as HTML",
  "suggestedImageQuery": "2-4 words describing a generic scene, never a specific person",
  "section": "one of politics | business | sports | life | local-news",
  "aboutState": true,${askOpinion ? `
  "isOpinion": false,` : ""}${askSituation ? `
  ${SITUATION_FIELD},` : ""}
  "keyFacts": ["3 short bullet facts a reader needs: what happened, where, when / what is next. Only from the source."],
  "faqs": [{"q": "a question a ${state} reader would search about this story", "a": "a 1-2 sentence answer taken only from the source"}]
}
"faqs": 3 questions when the source answers 3 (otherwise 2), the way people type them into Google; only ones the source answers.`;

  const out = restoreSourceSpellings(await callWithFallback(prompt), sourceText);
  const title = stateBodyTitle(out.title, state, sourceText);
  // the box replaces "Key facts"; anything in it that is not in the source, and the story keeps "Key facts"
  let content = out.content;
  if (askSituation && isSituation(title)) {
    const box = restoreSourceSpellings({ title: "", summary: "", content: situationBox(out.situation, state), suggestedImageQuery: "" }, sourceText).content;
    const wrong = box ? situationProblems(box, sourceText, [siteName, state, city, publisher]) : [];
    if (wrong.length) console.warn(`[situation] box left out: ${wrong.join("; ")}`);
    else if (box) content = box + content.replace(/^<aside class="key-facts">[\s\S]*?<\/aside>\n?/, "");
  }
  return { ...out, title, content };
}

/**
 * Put the source's own spelling back on names the model altered.
 *
 * Two correction requests in one week were the same failure: the model
 * rewrote "Debus" as "Debas" and "Rutschilling" as "Ruschilling", an
 * unusual name nudged toward a more familiar one. A prompt rule lowers the
 * rate; it cannot make it zero for that kind of error. This does.
 *
 * Every capitalised word in the output that does not occur in the source is
 * compared with the source's capitalised words. If one starts the same and is
 * one letter off (two for long words), it is a misspelling of that name and
 * is replaced with the source's form. A word with no near match is left
 * alone: ordinary sentence-initial words have nothing close in the source.
 */
function editDistance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 99;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0]!;
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j]!;
      prev[j] = Math.min(prev[j]! + 1, prev[j - 1]! + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length]!;
}

export function restoreSourceSpellings(result: RewriteResult, sourceText: string): RewriteResult {
  const NAME = /\b[A-Z][a-zA-Z'’-]{3,}\b/g;
  const sourceNames = new Set(sourceText.replace(/<[^>]*>/g, " ").match(NAME) || []);
  if (sourceNames.size === 0) return result;
  const candidates = Array.from(sourceNames);

  const fixes = new Map<string, string>();
  const scan = (text: string) => {
    for (const word of Array.from(new Set((text || "").replace(/<[^>]*>/g, " ").match(NAME) || []))) {
      if (sourceNames.has(word) || fixes.has(word) || isOrdinaryWord(word)) continue;
      let best = "";
      let bestD = 3;
      for (const c of candidates) {
        // a word in capitals is a banner or an acronym, not the spelling of a name
        if ((c === c.toUpperCase()) !== (word === word.toUpperCase())) continue;
        if (c[0] !== word[0] || c.toLowerCase() === word.toLowerCase()) continue;
        // "Debus's", "Americans", "Republican": an ending added to a source
        // word is grammar, not a misspelling.
        if (sameWordOtherForm(word, c)) continue;
        const d = editDistance(word, c);
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
      // One letter changed, dropped or added. Two would turn "Coloradans"
      // into "Colorado"; the names that were actually mangled were one off.
      if (best && bestD === 1 && word.length >= 5) fixes.set(word, best);
    }
  };
  scan(result.title);
  scan(result.summary);
  scan(result.content);
  if (fixes.size === 0) return result;

  const apply = (text: string) => {
    let out = text || "";
    for (const [wrong, right] of Array.from(fixes)) {
      out = out.replace(new RegExp(`\\b${wrong.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "g"), right);
    }
    return out;
  };
  console.log(`[rewriter] restored source spellings: ${Array.from(fixes).map(([w, r]) => `${w}->${r}`).join(", ")}`);
  return { ...result, title: apply(result.title), summary: apply(result.summary), content: apply(result.content) };
}

export function buildOpinionPrompt(
  siteName: string,
  state: string,
  city: string,
  title: string,
  description: string,
  penName: string
): string {
  return `You are ${penName}, a seasoned opinion columnist for ${siteName} in ${city}, ${state}. You have years of experience writing thoughtful commentary for ${state} readers.

Write an ORIGINAL opinion/editorial piece inspired by the following trending topic.

WRITING STYLE:
- 800-1200 words
- Write in YOUR unique voice — conversational but authoritative
- Take a clear, moderate position with well-reasoned arguments
- Include counterarguments and address them fairly
- Support your points only with facts present in the source material. Do not
  reach for "as officials confirmed this week" or "studies from [institution]
  show" unless the source actually says so — inventing a source to sound
  authoritative is fabrication.
- Make it relevant to ${state} residents — how does this topic affect people in ${city}?
- Open with a hook that draws readers in (anecdote, question, bold statement)
- Include a provocative but not inflammatory headline

SOURCE ATTRIBUTION:
- Cite only what the source cites. Never attribute a statement to federal data,
  state officials or any named office unless the source material does.
- Do NOT present unverified claims as facts
- Clearly separate your opinion from factual reporting

FORBIDDEN TOPICS (do NOT write opinions about):
Race, religion, gender identity, sexual orientation, abortion, suicide, mass shootings, child abuse, sexual assault, genocide, slavery, or terrorism. If the topic is too sensitive, write about a related but safer angle.

LEGAL SAFETY (MANDATORY):
- NEVER accuse anyone of a crime — use "alleged", "accused of", "charged with"
- NEVER say someone is "guilty" unless convicted by a court
- NEVER publish private info: addresses, phone numbers, medical details
- NEVER name minors or sexual assault victims
- Use "reportedly", "allegedly", "according to authorities" when in doubt

FORMATTING:
- HTML with <h2>, <h3>, <p>, <strong>, <em> tags
- Do NOT include the main <h1> title

TOPIC FOR INSPIRATION:
Headline: ${title}
Details: ${description}

Return ONLY a valid JSON object (no markdown code fences):
{
  "title": "your opinion headline",
  "summary": "2-3 sentence meta description under 160 characters",
  "content": "full HTML article body",
  "suggested_image_query": "2-4 word stock photo search query describing the VISUAL SCENE. Be specific and visual, NOT abstract."
}`;
}

// ─── LLM Provider Implementations ───

async function callGemini(prompt: string): Promise<RewriteResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY not set");

  const model = await getConfig("llm_model_gemini", "gemini-2.0-flash");
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 4096,
          responseMimeType: "application/json",
        },
      }),
    }
  );

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Gemini API error ${res.status}: ${err}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  return parseRewriteResponse(text);
}

/**
 * The token-limit and temperature parameters this OpenAI model accepts.
 *
 * The reasoning models — the gpt-5 family and the o-series — reject
 * `max_tokens` outright ("Unsupported parameter ... use max_completion_tokens
 * instead") and only accept the default temperature. Everything before them
 * takes `max_tokens` and an arbitrary temperature. There is no parameter set
 * that satisfies both, so the model name has to decide, and configuring a
 * cheaper model is otherwise an instant 400.
 */
function openAiLimits(model: string): Record<string, unknown> {
  if (/^(gpt-[5-9]|o[0-9])/.test(model)) {
    return { max_completion_tokens: 4096 };
  }
  return { max_tokens: 4096, temperature: 0.7 };
}

async function callOpenAI(prompt: string): Promise<RewriteResult> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY not set");

  const model = await getConfig("llm_model_openai", "gpt-4o-mini");
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      response_format: { type: "json_object" },
      messages: [{ role: "user", content: prompt }],
      ...openAiLimits(model),
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`OpenAI API error ${res.status}: ${err}`);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content || "";
  return parseRewriteResponse(text);
}

/**
 * Grok, through xAI's API.
 *
 * The request is OpenAI's: xAI implements /v1/chat/completions compatibly, so
 * this is the same call with a different base URL, and openAiLimits applies
 * unchanged.
 *
 * The key must come from console.x.ai and starts with "xai-". A key issued at
 * grok.com/dashboard/api-keys looks plausible, starts with "grok_", and is
 * rejected here with "Incorrect API key provided" — it is scoped to the Cursor
 * agent API, which runs coding agents and does not generate text. Checked
 * against the live endpoint rather than assumed.
 */
/**
 * Groq (open models on fast hardware, OpenAI-compatible API), the same provider
 * the Expres network uses. Default model openai/gpt-oss-120b; set
 * llm_model_groq in pipeline_config to change it. Low temperature: the
 * rewrite must keep names and figures exactly as in the source.
 */
async function callGroq(prompt: string): Promise<RewriteResult> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error("GROQ_API_KEY not set");
  const model = await getConfig("llm_model_groq", "openai/gpt-oss-120b");
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      response_format: { type: "json_object" },
      messages: [{ role: "user", content: prompt }],
      // gpt-oss reasons before it answers and those tokens count against this
      // cap; at 4096 a long source ran out mid-JSON ("max completion tokens
      // reached"), so the room is doubled
      max_tokens: 8192,
      temperature: 0.3,
    }),
  });
  if (!res.ok) throw new Error(`Groq API error ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  return parseRewriteResponse(data?.choices?.[0]?.message?.content || "");
}

/**
 * DeepSeek (OpenAI-compatible API), the cheapest writer measured on the
 * Romanian papers: about $0.0076 a story against $0.0106 for Haiku. Flash with
 * thinking switched off: the rewrite needs no chain of thought, and thinking
 * would bill its tokens and ignore the temperature. Set llm_model_deepseek in
 * pipeline_config to change the model.
 */
async function callDeepSeek(prompt: string): Promise<RewriteResult> {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) throw new Error("DEEPSEEK_API_KEY not set");
  const model = await getConfig("llm_model_deepseek", "deepseek-flash");
  const res = await fetch("https://api.deepseek.com/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      thinking: { type: "disabled" },
      response_format: { type: "json_object" },
      messages: [{ role: "user", content: prompt }],
      max_tokens: 8192,
      temperature: 0.3,
    }),
    signal: AbortSignal.timeout(120000),
  });
  if (!res.ok) throw new Error(`DeepSeek API error ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  return parseRewriteResponse(data?.choices?.[0]?.message?.content || "");
}

async function callXai(prompt: string): Promise<RewriteResult> {
  const apiKey = process.env.XAI_API_KEY;
  if (!apiKey) throw new Error("XAI_API_KEY not set");

  const model = await getConfig("llm_model_xai", "grok-4-fast-non-reasoning");
  const res = await fetch("https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      response_format: { type: "json_object" },
      messages: [{ role: "user", content: prompt }],
      max_tokens: 4096,
      temperature: 0.7,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`xAI API error ${res.status}: ${err}`);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content || "";
  return parseRewriteResponse(text);
}

async function callAnthropic(prompt: string): Promise<RewriteResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY not set");

  const model = await getConfig("llm_model_anthropic", "claude-haiku-4-5");
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: 4096,
      temperature: 0.7,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Anthropic API error ${res.status}: ${err}`);
  }

  const data = await res.json();
  const text = data?.content?.[0]?.text || "";
  return parseRewriteResponse(text);
}

// ─── Provider dispatch ───

const PROVIDER_FNS: Record<LLMProvider, (prompt: string) => Promise<RewriteResult>> = {
  gemini: callGemini,
  deepseek: callDeepSeek,
  openai: callOpenAI,
  anthropic: callAnthropic,
  xai: callXai,
  groq: callGroq,
};

/**
 * Key facts at the top and a short Q&A at the end of every story: the forms
 * search engines and AI assistants quote ("People also ask", AI answers).
 * They are part of the content, so the name/number fact check covers them.
 */
function withSearchExtras(content: string, keyFacts: unknown, faqs: unknown): string {
  const e = (x: string) => String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const facts = Array.isArray(keyFacts) ? keyFacts.map(String).map((x) => x.trim()).filter((x) => x.length > 8 && x.length < 260).slice(0, 4) : [];
  const qa = Array.isArray(faqs) ? (faqs as Array<{ q?: string; a?: string }>).filter((x) => x?.q && x?.a && String(x.a).length > 10).slice(0, 3) : [];
  const top = facts.length >= 2 ? `<aside class="key-facts"><p class="key-facts-h">Key facts</p><ul>${facts.map((f) => `<li>${e(f)}</li>`).join("")}</ul></aside>\n` : "";
  const end = qa.length >= 2 ? `\n<section class="story-qa"><h2>Questions answered</h2>${qa.map((x) => `<h3>${e(String(x.q))}</h3><p>${e(String(x.a))}</p>`).join("")}</section>` : "";
  return `${top}${content}${end}`;
}

function parseRewriteResponse(text: string): RewriteResult {
  const cleaned = text
    .replace(/^```json?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  const json = JSON.parse(cleaned);
  return {
    title: json.title || "",
    summary: json.summary || "",
    content: withSearchExtras(json.content || "", json.keyFacts, json.faqs),
    suggestedImageQuery: json.suggested_image_query || json.suggestedImageQuery || "",
    section: typeof json.section === "string" ? json.section.trim().toLowerCase() : undefined,
    aboutState: typeof json.aboutState === "boolean" ? json.aboutState : undefined,
    isOpinion: json.isOpinion === true,
    situation: json.situation ?? undefined,
  };
}

/** The section to file a story under: the model's choice when valid, else the feed's. */
export function sectionFor(rewrite: RewriteResult, fallback: string): string {
  const s = (rewrite.section || "").replace(/\s+/g, "-");
  return (SECTIONS as readonly string[]).includes(s) ? s : fallback;
}

/**
 * Call LLM with automatic fallback chain.
 * Tries each provider in the chain until one succeeds.
 */
/**
 * One provider's failure, short enough that three of them fit in the column
 * this gets stored in.
 *
 * The providers answer errors with a pretty-printed JSON object several
 * hundred characters long. Three of those concatenated overflowed
 * feed_items.error_message, which truncated the message after the first
 * provider — so for days the queue read "All LLM providers failed: gemini:
 * API key not valid…" and nothing at all about OpenAI or Anthropic, which is
 * where the actual answer was. The status code and the provider's own message
 * are the whole diagnosis; the rest is formatting.
 */
function compactError(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  const status = text.match(/\b(\d{3})\b/)?.[1];
  const message =
    text.match(/"message"\s*:\s*"((?:[^"\\]|\\.)*)"/)?.[1] ||
    text.replace(/\s+/g, " ").slice(0, 120);
  return [status, message.slice(0, 120)].filter(Boolean).join(" ");
}

async function callWithFallback(prompt: string): Promise<RewriteResult> {
  const chain = await getProviderChain();
  const errors: string[] = [];

  for (const provider of chain) {
    try {
      const result = await PROVIDER_FNS[provider](prompt);
      return result;
    } catch (error) {
      errors.push(`${provider}: ${compactError(error)}`);
      console.error(`LLM ${provider} failed, trying next...`, error);
    }
  }

  throw new Error(`All LLM providers failed: ${errors.join(" | ")}`);
}

/** Fresh answers for the box of a story already published, from what its source says now. */
export async function askSituationAgain(title: string, state: string, sourceText: string): Promise<unknown> {
  const out = await callWithFallback(`You update the "What we know so far" box of a local news story in ${state}. Story headline: ${title}

Use only the source text below. Invent nothing, copy names, figures and dates exactly, and give the latest state of things the source reports.

SOURCE:
${sourceText.slice(0, 12000)}

Return ONLY valid JSON, no markdown fences:
{
  ${SITUATION_FIELD}
}`);
  return out.situation;
}

// ─── Public API ───

export async function rewriteArticle(
  siteName: string,
  state: string,
  city: string,
  title: string,
  description: string,
  sourceUrl: string,
  category: string
): Promise<RewriteResult> {
  const prompt = buildNewsPrompt(siteName, state, city, title, description, sourceUrl, category);
  return callWithFallback(prompt);
}

/**
 * Rewrite a paid advertorial for one specific site.
 *
 * A campaign is bought once and runs across the network, so without this every
 * site publishes a byte-identical copy — fifty duplicates on fifty domains,
 * which is the pattern Google calls scaled content abuse and which would cost
 * the whole network its AdSense at once, not one site.
 *
 * The hard constraint is that this is someone's paid message: the wording and
 * the local framing may change, the claims may not. Inventing a detail about a
 * paying client is a worse failure than duplicate content, so the prompt is
 * explicit that facts, names, figures and offers are to be carried over
 * untouched.
 */
/**
 * A distinct way in for each outlet.
 *
 * Fifty sites were handed the same instruction — "rewrite so it does not read
 * identically" — and a model given the same instruction fifty times lands in
 * the same place fifty times. The first real campaign went out as
 * "Exploring The Mesopotamian by novelist Fazle Chowdhury", "Exploring The
 * Mesopotamian by Fazle Chowdhury" and "Exploring Fazle Chowdhury's novel
 * The Mesopotamian": three headlines, one headline. A search engine reads
 * those as one source, which is the whole thing the rewrite was paid for.
 *
 * So each outlet is given an angle instead: a different true thing to lead
 * with, out of the same facts. Picked from the site name, so a site keeps its
 * angle between runs and a resumed campaign does not start over.
 */
const ANGLES: string[] = [
  "Lead with the person at the centre of it — who they are and what they did.",
  "Lead with the single most concrete number, date or measurement in the copy.",
  "Lead with what changes for the reader: what they can do now that they could not before.",
  "Lead with the problem this exists to solve, stated plainly before the solution.",
  "Lead with the timing — why now, what makes this the moment.",
  "Lead with the comparison: what this replaces, and how the old way worked.",
  "Lead with the thing most readers would get wrong about this, then correct it.",
  "Lead with the origin: where it started and what it was built out of.",
  "Lead with the scale of it — how many, how far, how long.",
  "Lead with the detail a careless writer would leave out, and build from there.",
];

function angleFor(siteName: string): string {
  let hash = 0;
  for (let i = 0; i < siteName.length; i++) {
    hash = (hash * 31 + siteName.charCodeAt(i)) >>> 0;
  }
  return ANGLES[hash % ANGLES.length]!;
}

export async function rewriteCampaignForSite(
  siteName: string,
  state: string,
  city: string,
  title: string,
  content: string,
  sponsorName: string
): Promise<RewriteResult> {
  const prompt = `You are an editor at ${siteName}, a local news outlet serving ${city}, ${state}.

You are preparing a piece of SPONSORED CONTENT for publication. The sponsor is ${sponsorName || "the advertiser"}.

Rewrite the copy below in your own words so it reads naturally to a reader in ${city}, ${state}.

YOUR ANGLE FOR THIS OUTLET: ${angleFor(siteName)}
Every outlet running this story has been given a different angle. Yours is the one above. Build the opening and the headline around it, using only facts already in the copy.

ABSOLUTE RULES — breaking any of these is worse than a dull rewrite:
- Do NOT invent, add, change or remove any fact, claim, statistic, price, date, product name, company name, contact detail or offer. Everything factual must come from the source copy and survive unchanged.
- Do NOT invent quotes or attribute statements to anyone not already quoted.
- Do NOT add local details you were not given. You may address the local reader in general terms; you may not claim the sponsor has a branch in ${city} or anything similar unless the copy says so.
- Do NOT write it as news. It is an advertisement and must not imitate newsroom reporting.
- Keep roughly the same length as the source.

THE HEADLINE IS THE PART THAT GOES WRONG. It must:
- come out of your angle, not out of the source headline;
- NOT reuse the source headline's wording, word order or shape — rearranging its words into a new order is the failure this is meant to prevent;
- NOT begin with the same word as the source headline;
- read like a sentence somebody would say, not a title with the words shuffled.
A headline that a reader could not tell apart from the source headline is a failed rewrite, however good the body is.

Return ONLY valid JSON, no markdown fences:
{
  "title": "a headline built on YOUR ANGLE — 6 to 12 words, plain, non-sensational",
  "summary": "one or two sentences, under 200 characters",
  "content": "the rewritten body as HTML using only <p>, <h2>, <ul>, <li>, <strong> tags",
  "suggestedImageQuery": "2-4 English keywords describing a suitable photo"
}

SOURCE HEADLINE:
${title}

SOURCE COPY:
${content}`;

  return callWithFallback(prompt);
}

/**
 * Short article rewrite for seed/breaking mode (300-500 words).
 * Faster, cheaper, used for initial site population.
 */
export async function rewriteArticleShort(
  siteName: string,
  state: string,
  city: string,
  title: string,
  description: string,
  category: string
): Promise<RewriteResult> {
  const prompt = `You are a news journalist writing a SHORT article for ${siteName}, a ${state} news publication in ${city}.

Write a concise 300-500 word news article. Be direct and factual.

RULES:
- 300-500 words ONLY — short and punchy
- Original headline, different from the source
- Strong opening paragraph with the key facts
- 2-3 short body paragraphs with context
- One subheading (H2) to break up the text
- Third person, objective tone
- Attribute facts generically: "officials said", "authorities confirmed", "records show"
- NEVER name other news outlets as sources
- NEVER accuse anyone — use "alleged", "accused of", "charged with"
- NEVER publish private info or name minors/victims
- Add a brief ${state} local angle where possible
- HTML format: <h2>, <p>, <strong>, <em> tags
- Do NOT include <h1> title

Topic: ${title}
Details: ${description}
Category: ${category}

Return ONLY valid JSON (no code fences):
{
  "title": "headline",
  "summary": "meta description under 160 chars",
  "content": "HTML article body",
  "suggested_image_query": "2-4 word visual scene description for stock photo"
}`;
  return callWithFallback(prompt);
}

export async function generateOpinion(
  siteName: string,
  state: string,
  city: string,
  title: string,
  description: string
): Promise<RewriteResult> {
  const penNames = [
    "James Whitfield",
    "Sarah Mitchell",
    "David Chen",
    "Maria Rodriguez",
    "Robert Thompson",
  ];
  const penName = penNames[Math.floor(Math.random() * penNames.length)];
  const prompt = buildOpinionPrompt(siteName, state, city, title, description, penName);
  return callWithFallback(prompt);
}
