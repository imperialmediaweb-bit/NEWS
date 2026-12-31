import { isOrdinaryWord, sameWordOtherForm } from "./ordinary-words";
import type { RewriteResult } from "@/lib/pipeline/rewriter";

/**
 * Names and numbers must match the source exactly.
 *
 * The rewriting model sometimes "corrects" an unusual spelling to a more
 * common one (Moffett → Moffitt) or replaces a figure with one it remembers
 * (16,000 → 12,000). Readers, and the people written about, notice; a PR firm
 * asked for exactly those two corrections. This compares every number and
 * every name in the rewrite with the source text and lists what does not
 * appear there. The caller rewrites once more, then drops the story if it
 * still fails.
 */
const strip = (h: string) => blocks(h).replace(/\s+/g, " ");
/** Text with one line per paragraph, heading or list item, so words from two of them never look like one name. */
const blocks = (h: string) => h.replace(/<\/(?:p|h\d|li|ul|ol|aside|section|div|blockquote)>|<br[^>]*>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&#8217;|&#8216;|&rsquo;|&lsquo;/g, "'").replace(/&quot;|&ldquo;|&rdquo;|&#8220;|&#8221;/g, '"').replace(/[\u00a0\u202f\u2009]/g, " ").replace(/[\u2010\u2011]/g, "-");
const norm = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[’‘]/g, "'").toLowerCase();

// capitalised words that are not names (sentence starts, days, months, titles, generic nouns)
const COMMON = new Set(("the a an and or but in on at for of to from by with after before during as this that these those it its he she they we his her their our " +
  "monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december " +
  "mr mrs ms dr gov governor sen senator rep representative mayor president sheriff chief police department county city state university college school " +
  "north south east west new st saint mount fort lake river street avenue road highway interstate park center county's state's city's " +
  "according officials residents local news express newsroom thanksgiving christmas easter halloween " +
  "united states america american americans nation national federal president association department office board council committee commission " +
  "key facts questions answered").split(" "));

const key = (w: string) => norm(w).replace(/['’]s$/, "").replace(/[.'’-]+$/, "");

export function factCheck(r: RewriteResult, source: string, allowed: string[] = []): string[] {
  // Title Case headlines ("Eureka Shootings Leaves Deputy") make every word look like a name:
  // their names are checked where they also appear in the body, so the title is left out then.
  const tw = r.title.split(/\s+/).filter((w) => /^[A-Za-z]/.test(w));
  const titleCase = tw.length >= 4 && tw.filter((w) => /^[A-Z]/.test(w)).length / tw.length > 0.6;
  const out = blocks(`${titleCase ? "" : r.title}\n${r.summary}\n${r.content}`);
  // the same for section headings and bold labels ("Investigation Findings", "Legacy"): ordinary words in capitals.
  // Only the name checks skip them; numbers and quotes are still read everywhere.
  const capitals = (t: string) => { const w = t.replace(/<[^>]+>/g, " ").split(/\s+/).filter((x) => /^[A-Za-z]/.test(x)); return w.length > 0 && w.filter((x) => /^[A-Z]/.test(x)).length / w.length > 0.6; };
  const body = r.content
    .replace(/<h[2-6]\b[^>]*>([\s\S]*?)<\/h[2-6]>/gi, (all, t) => (capitals(t) ? "\n" : all))
    .replace(/(<(?:p|li)\b[^>]*>\s*)<(strong|b)>([^<]*)<\/\2>/gi, (_, open, tag, t) => (/[:.]\s*$/.test(t) && t.trim().split(/\s+/).length <= 4 ? `${open} ` : `${open}<${tag}>${t}</${tag}>`));
  const names = blocks(`${titleCase ? "" : r.title}\n${r.summary}\n${body}`);
  const src = norm(strip(source));
  // first names seen before each surname in the source, and surnames after each first name
  const before = new Map<string, Set<string>>(), after = new Map<string, Set<string>>();
  for (const m of blocks(source).match(/\b[A-Z][a-zA-Z'’-]*\.?(?:[ \t]+["“]?[A-Z][a-zA-Z'’-]*\.?["”]?){1,5}/g) || []) {
    const run = m.replace(/["“”]/g, "").split(/[ \t]+/).map(key).filter((k) => k.length > 1);
    // up to two words back, for "Laura Lynn Miller"
    run.forEach((b, i) => run.slice(Math.max(0, i - 2), i).forEach((a) => {
      if (COMMON.has(a) || GROUPS.has(a) || COMMON.has(b)) return;
      (before.get(b) || before.set(b, new Set()).get(b)!).add(a);
      (after.get(a) || after.set(a, new Set()).get(a)!).add(b);
    }));
  }
  const extra = norm(allowed.join(" "));
  const problems: string[] = [];

  // numbers: 3+ digits, or anything with a comma, decimal point, % or $ — must be in the source
  const srcNums = new Set((src.match(/\d[\d,.]*/g) || []).map((n) => n.replace(/,/g, "").replace(/\.$/, "")));
  for (const m of out.match(/\$?\d[\d,]*(\.\d+)?%?/g) || []) {
    const n = m.replace(/[$%]/g, "").replace(/,/g, "").replace(/\.$/, "");
    if (!n || (n.length < 3 && !/[.$%]/.test(m))) continue; // small counts are often written as words; "Dec. 16," is a date
    if (/^20[0-3]\d$/.test(n) && (srcNums.has(n) || extra.includes(n))) continue;
    if (srcNums.has(n) || extra.includes(n)) continue;
    const v = Number(n);
    if (Number.isFinite(v) && v > 0 && Array.from(srcNums).some((x) => { const y = Number(x); return y > 0 && Math.abs(y - v) / Math.max(y, v) < 0.01 && y !== v && String(y).length === String(v).length; })) continue;
    problems.push(`number ${m}`);
  }

  const inSource = (k: string) => new RegExp(`\\b${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/-/g, "[- ]?")}`).test(src) || extra.includes(k);

  // names: runs of 2-4 capitalised words; every distinctive word must appear in the source
  const seen = new Set<string>();
  for (const m of names.match(/\b[A-Z][a-zA-Z'’-]*\.?(?:[ \t]+(?:[A-Z]\.|[A-Z][a-zA-Z'’-]+)){1,3}\b/g) || []) {
    // "in November. How": a full stop after a whole word ends the sentence
    for (const run of m.split(/(?<=(?:[a-z]{4,}|[A-Z]{2,})\.|['’]s)[ \t]+/)) {
      const words = run.split(/[ \t]+/).map(key).filter((k) => k.length >= 3 && !COMMON.has(k) && !STARTERS.has(k) && !/-(?:year|month|week|day)s?-old$/.test(k));
      for (const k of words) {
        if (seen.has(k)) continue;
        seen.add(k);
        if (!inSource(k)) problems.push(`name "${k}" (in "${run}")`);
      }
      // no "John Smith" made of two people: the source knows this surname with another first name, and this first name with another surname
      for (let i = 0; i + 1 < words.length; i++) {
        const [a, b] = [words[i], words[i + 1]];
        if (GROUPS.has(a) || GROUPS.has(b) || extra.includes(a) || extra.includes(b)) continue;
        const firsts = before.get(b), lasts = after.get(a);
        if (firsts?.size && lasts?.size && !firsts.has(a) && !lasts.has(b)) problems.push(`name "${run}": the source has "${Array.from(firsts)[0]} ${b}"`);
      }
    }
  }

  // a name on its own in the middle of a sentence ("..., Hadden said")
  for (const m of Array.from(names.matchAll(/[a-z,;][ \t]+([A-Z][a-z]+(?:[A-Z'’-][a-zA-Z]+)*)\b/g))) {
    const k = key(m[1]);
    if (k.length < 4 || COMMON.has(k) || STARTERS.has(k) || seen.has(k)) continue;
    seen.add(k);
    if (!inSource(k)) problems.push(`name "${m[1]}"`);
  }

  return Array.from(new Set([...problems, ...alteredQuotes(out, source)])).slice(0, 12);
}

/** Parts of institution names, which combine freely ("House Republicans", "Circuit Court"). */
const GROUPS = new Set(("house senate court courts circuit district supreme appeals republican republicans democrat democrats democratic gop party " +
  "secretary attorney general judge justice coach director speaker congress congressional congressman congresswoman administration agency bureau center institute " +
  "foundation association union league conference team hospital health medical bank company corporation inc llc act bill day week mass street public chair chairman chairwoman church cathedral high middle elementary").split(" "));

/** Words that open a sentence, a heading or a question; capitalised, but never a name. */
const STARTERS = new Set(("who what when where why how which whose yes some several many most another other others each every both all any more " +
  "under over about besides while since because although however also there here then now only still later earlier meanwhile judging lawmakers " +
  "can could will would should does did has have had are was were not one two three four five six seven eight nine ten first second third").split(" "));

/** Quotations must be word for word in the source: a changed quote puts words in somebody's mouth. */
export function alteredQuotes(text: string, source: string): string[] {
  // letters and digits only: a broken drop cap in the source ("T his is") is not a changed quote
  const flat = (t: string) => norm(strip(t)).replace(/[^a-z0-9]+/g, "");
  const src = flat(source), bad: string[] = [];
  for (const line of text.split("\n")) {
    // straight marks are paired in order; a line where they don't pair up can't be read safely
    const straight = line.split('"');
    const said = [...(line.match(/“[^“”]*”/g) || []).map((q) => q.slice(1, -1)), ...(straight.length % 2 ? straight.filter((_, i) => i % 2) : [])];
    for (const q of said) {
      // checked sentence by sentence (two may be joined around "she said"); "..." and [editor's words] split it too
      for (const part of q.split(/\.{3}|…|\[[^\]]*\]|(?<=[a-z]{3,}[.!?])\s+/)) {
        if (part.trim().split(/\s+/).length >= 4 && !src.includes(flat(part))) bad.push(`quote "${part.trim().slice(0, 70)}"`);
      }
    }
  }
  return bad;
}

function lev(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/** Never a name spelled from a banner in capitals ("DONATE TO MAKE...", which once turned Mike DeWine into "MAKE DeWine"). */
export const sameCase = (a: string, b: string) => /^[A-Z'’-]+$/.test(a) === /^[A-Z'’-]+$/.test(b);

/**
 * Put the source's own spelling back: a capitalised word in the rewrite that is
 * not in the source but is one or two letters away from exactly one name in
 * the source (Moffitt → Moffett, Smethils → Smethills) is replaced by it.
 */
export function repairNames(r: RewriteResult, source: string): { rewrite: RewriteResult; fixed: string[] } {
  const srcWords = Array.from(new Set((strip(source).match(/\b[A-Z][a-zA-Z'’-]{2,}\b/g) || [])));
  const srcSet = new Set(srcWords.map((w) => w.toLowerCase()));
  const fixed: string[] = [];
  const fix = (text: string) => text.replace(/\b[A-Z][a-zA-Z'’-]{3,}\b/g, (w) => {
    if (srcSet.has(w.toLowerCase()) || COMMON.has(w.toLowerCase()) || isOrdinaryWord(w)) return w;
    const near = srcWords.filter((s) => sameCase(s, w) && s[0] === w[0] && !sameWordOtherForm(s, w) && lev(s.toLowerCase(), w.toLowerCase()) <= (w.length >= 7 ? 2 : 1));
    if (near.length !== 1) return w;
    fixed.push(`${w} → ${near[0]}`);
    return near[0];
  });
  const rewrite = { ...r, title: fix(r.title), summary: fix(r.summary), content: r.content.replace(/>([^<]+)</g, (_, t) => `>${fix(t)}<`) };
  return { rewrite, fixed: Array.from(new Set(fixed)) };
}

/** Durations the source never gave ("for several days", "for weeks"): a new claim about how long something lasts. */
export function inventedDurations(r: RewriteResult, source: string): string[] {
  const re = /\b(?:for\s+)?(?:several|a few|many|multiple)\s+(?:hours|days|weeks|months)\b|\bfor\s+(?:days|weeks|months)\b|\bindefinitely\b|\buntil further notice\b/gi;
  const src = norm(strip(source));
  return Array.from(new Set((strip(`${r.title} ${r.summary} ${r.content}`).match(re) || []).filter((p) => !src.includes(norm(p).replace(/^for\s+/, "")))));
}
