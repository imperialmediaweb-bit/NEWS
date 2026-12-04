/**
 * Customers often paste text written in ChatGPT, with Markdown marks: **bold**, # headings, ---.
 * These turn them into plain formatting instead of showing the symbols on the page.
 */
const inline = (s: string) => s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/__(.+?)__/g, "<strong>$1</strong>").replace(/(^|[\s(])\*(?!\s)([^*\n]+?)\*(?=[\s).,;:!?]|$)/g, "$1<em>$2</em>");
const same = (a: string, b: string) => a.replace(/<[^>]+>|[*#_]/g, "").replace(/\W+/g, " ").trim().toLowerCase() === b.replace(/\W+/g, " ").trim().toLowerCase();

/** One escaped paragraph of plain text → its HTML (heading, rule or paragraph); "" to drop it. */
export function mdParagraph(escaped: string, title = ""): string {
  const p = escaped.trim();
  if (/^(-{3,}|\*{3,}|_{3,})$/.test(p)) return "";
  const h = /^#{1,4}\s+([\s\S]+)$/.exec(p);
  if (h) return title && same(h[1], title) ? "" : `<h2>${inline(h[1].replace(/\*\*/g, ""))}</h2>`;
  return `<p>${inline(p)}</p>`;
}

/** The same, applied to HTML already published as <p>…</p> paragraphs. */
export function mdFixHtml(html: string, title = ""): string {
  return html.replace(/<p>([\s\S]*?)<\/p>/g, (_m, inner: string) => mdParagraph(inner, title)).replace(/\n{3,}/g, "\n\n");
}

/** A ~155-character summary without Markdown marks, the "FOR IMMEDIATE RELEASE" line or the repeated headline. */
export function mdSummary(text: string, title = ""): string {
  const t = text.replace(/<h2>[\s\S]*?<\/h2>/g, " ").replace(/<[^>]+>/g, " ")
    .split(/\n+/).filter((l) => !(/^\s*#{1,4}\s/.test(l) && title && same(l.replace(/^\s*#+\s*/, ""), title))).join(" ")
    .replace(/\*\*|__|^#+\s*|\s#{1,4}\s/g, " ").replace(/\bFOR IMMEDIATE RELEASE\b/gi, " ")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
  return t.length <= 155 ? t : t.slice(0, 152).replace(/\s+\S*$/, "") + "…";
}

/** Plain text without Markdown marks (for text shown as text: directory descriptions, owner sites). */
export const mdStrip = (t: string) => (t || "").replace(/\*\*|__/g, "").replace(/^\s*#{1,4}\s+/gm, "").replace(/^\s*(-{3,}|\*{3,})\s*$/gm, "");
