/** "a Texas" but "an Ohio" ("Utah" sounds like "you"). */
export const aState = (state: string) => `${/^[AEIO]/.test(state) ? "an" : "a"} ${state}`;

/** A search description Google shows whole: at most `max` characters, cut after a sentence or a word. */
export function clip(text: string, max = 160): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  if (stop >= max * 0.55) return cut.slice(0, stop + 1);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:\u2013\u2014-]+$/, "")}…`;
}

const esc = (x: string) => x.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const linkable = (url: string) => {
  try {
    const u = new URL(url);
    return /^https?:$/.test(u.protocol) && !/(^|\.)google\.com$/.test(u.hostname);
  } catch {
    return false;
  }
};

/** The line under an automatic story that links to the reports it was written from. */
export function sourceLine(sources: { name: string; url: string }[]): string {
  const ok = sources.filter((s) => s.name && linkable(s.url));
  if (!ok.length) return "";
  return `\n<p class="story-source">Source${ok.length > 1 ? "s" : ""}: ${ok.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>`).join(", ")}</p>`;
}

/** The addresses in that line, for the story's structured data. */
export function sourceUrls(html: string): string[] {
  const line = html.match(/<p class="story-source">[\s\S]*?<\/p>/)?.[0] || "";
  return (line.match(/href="[^"]+"/g) || []).map((h) => h.slice(6, -1).replace(/&amp;/g, "&"));
}
