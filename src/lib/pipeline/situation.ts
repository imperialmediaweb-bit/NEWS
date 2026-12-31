import type { RewriteResult } from "@/lib/pipeline/rewriter";
import { factCheck, inventedDurations } from "@/lib/pipeline/fact-check";
import { TZ } from "@/config/timezones";

/**
 * "What we know so far": the box at the top of stories about something a reader has to act on
 * (a closed road, a crash, a storm, a power cut). Filled only from the source; a row the source
 * does not answer is left out, and a box that fails the fact check is not used at all.
 */
const TOPIC = /\b(clos(?:ed|es|ing|ure|ures)|reopen\w*|shut(?:s|ting)? down|detours?|crash(?:es)?|collision|pileup|derail\w*|sinkhole|outages?|without power|blackout|storms?|snowstorm|blizzard|hurricane|tornado(?:es)?|flood\w*|wildfires?|brush fire|evacuat\w*|landslide|mudslide|rockslide|boil[- ]water|water main|gas leak|explosion)\b/i;
export const isSituation = (text: string) => TOPIC.test(text);

export const SITUATION_FIELD = `"situation": null, or for a story about a closed or reopened road, a crash, a storm, flooding, a fire, a power or water outage or an evacuation that is happening now, has just happened or is scheduled, an object. Every value is one short plain sentence or phrase of at most 130 characters taken only from the source; use "" when the source does not say. No names of private people.
  {
    "now": "the state of things in one sentence with the exact place: what is closed, out or damaged, and for how long",
    "where": "the exact stretch, area or towns",
    "happened": "what happened and when, with the cause only if the source gives it",
    "affected": "who or how many are affected or hurt, with the source's own figures",
    "detour": "the way around, only if the source names it",
    "next": "what happens next, with the date the source gives",
    "unknown": "only what the source itself says is not known, not released or under investigation"
  }
  Use null for a look back at past events, a trial, a lawsuit, a business or school that closes, market news, and anything else.`;

const ROWS: Array<[string, string]> = [["where", "Where"], ["happened", "What happened"], ["affected", "Who is affected"], ["detour", "Way around"], ["next", "What is next"]];
const EMPTY = /^(n\/?a|none|null|unknown|not (?:stated|specified|given|mentioned|provided|available|known)\b.*|the source does(?:n['’]t| not).*|no (?:information|details?)\b.*)\.?$/i;

export function situationBox(raw: unknown, state: string, when = new Date(), updated = false): string {
  if (!raw || typeof raw !== "object") return "";
  const v = raw as Record<string, unknown>;
  const get = (k: string) => {
    const t = typeof v[k] === "string" ? (v[k] as string).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : "";
    return t.length < 4 || t.length > 220 || EMPTY.test(t) ? "" : t;
  };
  const esc = (x: string) => x.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const now = get("now");
  const rows = ROWS.map(([k, label]) => [label, get(k)]).filter(([, t]) => t && t !== now);
  if (now.length < 20 || rows.length < 2) return "";
  const day = when.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: TZ[state] || "America/New_York" });
  const unknown = get("unknown");
  // no <h2>, <p> or <strong>: the story page counts those for its contents list, drop cap and pull quotes
  return `<section class="wk" aria-label="What we know so far">\n<div class="wk-top"><div class="wk-h" role="heading" aria-level="2">What we know so far</div>\n<div class="wk-day">${updated ? "Updated" : "As of"} ${day}</div></div>\n<div class="wk-now">${esc(now)}</div>\n<dl>${rows.map(([l, t]) => `<div><dt>${l}</dt>\n<dd>${esc(t)}</dd></div>`).join("\n")}</dl>${unknown ? `\n<div class="wk-no"><b>Not known yet:</b> ${esc(unknown)}</div>` : ""}\n</section>\n`;
}

const NUM: Record<string, string> = { a: "1", an: "1", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10", twelve: "12" };

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** A year-end list or something from weeks ago is history, not "what we know so far" (a January crash once got the box on Dec. 31). */
export function notNow(box: string, source: string, today = new Date()): string[] {
  if (/\b(?:most[- ]read|year in review|(?:top|biggest) (?:\w+ )?stories of|look(?:ing)? back (?:at|on) (?:the year|20\d\d))\b/i.test(source.slice(0, 3000))) return ["a look back, not a developing story"];
  const text = box.replace(/<div class="wk-day">[\s\S]*?<\/div>/, "").replace(/<[^>]+>/g, " ");
  for (const m of Array.from(text.matchAll(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? (\d{1,2})\b(?:,? (20\d\d))?/g))) {
    const month = MONTHS.indexOf(m[1].toLowerCase());
    let d = new Date(Date.UTC(m[3] ? +m[3] : today.getUTCFullYear(), month, +m[2]));
    // no year given: "Dec. 28" read in January is last month, "Jan. 2" read in December is next week
    if (!m[3] && d.getTime() - today.getTime() > 183 * 864e5) d = new Date(Date.UTC(today.getUTCFullYear() - 1, month, +m[2]));
    if (!m[3] && today.getTime() - d.getTime() > 183 * 864e5) d = new Date(Date.UTC(today.getUTCFullYear() + 1, month, +m[2]));
    if (today.getTime() - d.getTime() > 14 * 864e5) return [`old date "${m[0]}"`];
  }
  return [];
}

/** "Cleared", "reopened", "resumed": the box may say so only when the source does. */
export function inventedState(box: string, source: string): string[] {
  const src = source.toLowerCase();
  return ["reopen", "resum", "cleared", "restored", "contained", "lifted", "evacuat", "closed"].filter((w) => new RegExp(`\\b${w}`, "i").test(box) && !src.includes(w) && !(w === "closed" && /clos(?:ure|ing|e)|shut/.test(src))).map((w) => `"${w}" is not in the source`);
}

/** What in the box is not in the source; empty when the box is sound. */
export function situationProblems(box: string, source: string, allowed: string[]): string[] {
  const r: RewriteResult = { title: "", summary: "", content: box, suggestedImageQuery: "" };
  // every length of time ("four weeks", "two-day") must be the source's own
  const spans = (t: string) => Array.from(t.replace(/<[^>]+>/g, " ").toLowerCase().matchAll(/\b(\d+|an?|one|two|three|four|five|six|seven|eight|nine|ten|twelve|several|few)[\s-]+(minute|hour|day|week|month|year)s?\b/g)).map((m) => `${NUM[m[1]] ?? m[1]} ${m[2]}`);
  const known = new Set(spans(source));
  const times = spans(box).filter((d) => !known.has(d)).map((d) => `duration "${d}"`);
  return [...times, ...notNow(box, source), ...inventedState(box, source), ...factCheck(r, source, [...allowed, String(new Date().getFullYear())]), ...inventedDurations(r, source)];
}

export const WK = /<section class="wk"[\s\S]*?<\/section>\n?/;
