import { GOOGLE_FOCUS } from "@/lib/google-focus";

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
