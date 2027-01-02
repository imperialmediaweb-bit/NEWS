import { GOOGLE_FOCUS, NOT_A_PLACE, ownStory } from "@/lib/google-focus";
import { citiesOf } from "@/lib/local-data";
import { PLACES } from "./relevance";

/**
 * Weak stories are not published (owner's decision, 28.12.2026): fewer than
 * MIN_STORY_WORDS words, or another outlet's opinion piece retold as news.
 * Only automatic news: paid articles, press releases and stories added by hand
 * don't pass through here. The papers of the Google test keep the old rules
 * until it is read on 10 January 2027.
 */
export const MIN_STORY_WORDS = 200;

export const skipsWeakStories = (siteSlug: string) => !GOOGLE_FOCUS.has(siteSlug);

/** Words the reader gets, without the "Key facts" box that only repeats them. */
export function storyWords(html: string): number {
  const text = html.replace(/<aside class="key-facts">[\s\S]*?<\/aside>|<section class="wk"[\s\S]*?<\/section>/g, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ");
  return text.split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).length;
}

const OPINION_PART = /^(opinions?|op-?eds?|editorials?|commentary|letters?|letters-to-the-editor|guest-(column|commentary|opinion)s?)$/i;
const OPINION_TITLE = /^\s*(opinion|op-?ed|editorial|commentary|guest (column|commentary|opinion)|letters? to the editor)\s*[:|\u2013\u2014-]/i;

/** The source files the piece under opinion: its address has an opinion section, or its headline says so. */
export function isOpinionSource(url: string, title: string): boolean {
  if (OPINION_TITLE.test(title)) return true;
  try {
    // the last part is the story's own name, not a section
    return new URL(url).pathname.split("/").filter(Boolean).slice(0, -1).some((p) => OPINION_PART.test(p));
  } catch {
    return false;
  }
}

/** The "news" is that a web page says nothing, or it retells an outlet's own advertising page. */
const EMPTY_TITLE = /\b(page|website|site|listing|notice|alert|article|post)\b.{0,40}\b(lacks?|contains? only|shows? only|offers? (no|only)|provides? no|has no|missing|without)\b.{0,30}\b(details?|information|content|data|notices?|text)\b|\b(advertising|media) (guide|kit|rates)\b/i;
const EMPTY_TEXT = /\b(page|source|article|listing|website)\b[^.]{0,60}\b(does not|doesn['\u2019]t|did not) (contain|include|provide|offer|list|give) (any |further |additional |specific |more )?(details?|information|content|text|data)\b|\bonly (technical|navigation|javascript|browser) (notices?|messages?|text|content)\b/i;
export function isEmptyStory(title: string, html: string): boolean {
  return EMPTY_TITLE.test(title) || EMPTY_TEXT.test(html.replace(/<[^>]+>/g, " ").slice(0, 900));
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** "Maryland man arrested here", "beats Arizona State": the other state is only where somebody comes from. */
const PERSON_OR_CLUB = "man|men|woman|women|couple|family|families|teen|boy|girl|native|resident|residents|driver|drivers|fugitive|suspect|trucker|tourist|tourists|company|firm|state|tech|a&m|college|university";
/**
 * The headline names another state and the story opens without a word about this one.
 * Full state names only: town names repeat from state to state and are also people's names.
 */
export function otherStateStory(title: string, html: string, state: string): string | null {
  const open = html.replace(/<aside[\s\S]*?<\/aside>/g, " ").replace(/<[^>]+>/g, " ").slice(0, 1500);
  if (ownStory(title, state) || ownStory(open, state)) return null;
  const both = `${title} ${open}`.toLowerCase();
  if (citiesOf(state).some(([c]) => new RegExp(`\\b${esc(c.toLowerCase())}\\b`).test(both))) return null;
  const t = title.replace(NOT_A_PLACE, " ");
  return Object.keys(PLACES).find((o) => o !== state && o !== "Washington" && new RegExp(`\\b${esc(o)}\\b(?! (${PERSON_OR_CLUB})\\b)`, "i").test(t)) || null;
}
