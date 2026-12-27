/**
 * A database that is busy or unreachable must not look like "this page does not exist": a 404 is kept
 * at the edge for up to a day, an error answer is not. Pages let the error through, except when the
 * address itself is something the database cannot read (class 22, e.g. stray bytes in a link): that is a real 404.
 */
export function isBadAddress(e: unknown): boolean {
  return String((e as { code?: unknown } | null)?.code || "").startsWith("22");
}
