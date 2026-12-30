/** The question on the order forms (optional) and the directory sign-up form (required), kept with the order next to the page and site the buyer came from. */
export const HEARD = ["ChatGPT", "Another AI assistant", "Google search", "Facebook or Instagram", "An email from us", "Someone recommended it", "I read this paper", "Other"];
export function withHeard(src: string, answer: unknown): string {
  const heard = HEARD.find((x) => x === answer);
  if (!heard) return src;
  try { return JSON.stringify({ heard, ...JSON.parse(src || "{}") }); } catch { return JSON.stringify({ heard }); }
}
