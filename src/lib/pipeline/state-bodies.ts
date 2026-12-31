import { citiesOf } from "@/lib/local-data";
import { PLACES } from "./relevance";

/**
 * A state's own bodies carry the state's name. Writing headlines "place first" made the model
 * turn "Arkansas Supreme Court" into "Little Rock Supreme Court" (a court that does not exist).
 * When a headline opens with one of the state's towns glued to such a body, put the name the
 * source uses back; when the source does not settle it, leave the headline alone.
 */
const BODY = "Supreme Court|Attorney General|Governor(?:-elect)?|Gov\\.|Legislature|Senate|State Police|Highway Patrol|DNR|Department of [A-Z][a-z]+";
const FULL: Record<string, string[]> = { DNR: ["DNR", "Department of Natural Resources"], "Gov.": ["Gov.", "Governor"], Governor: ["Governor", "Gov."] };

const placesOf = (state: string) => new Set([...(PLACES[state] || []), ...citiesOf(state).map(([c]) => c)].map((x) => x.toLowerCase()));

export function stateBodyTitle(title: string, state: string, source: string): string {
  const m = new RegExp(`^((?:[A-Z][\\w.'’-]*\\s){1,4}?)(${BODY})(?=[\\s,:'’]|$)`).exec(title);
  if (!m || /^\W*(?:s\s+)?(?:Cup|Ball)\b/.test(title.slice(m[0].length))) return title;
  const place = m[1].trim(), body = m[2], src = source.toLowerCase().replace(/\s+/g, " ");
  if (!placesOf(state).has(place.toLowerCase()) || src.includes(`${place} ${body}`.toLowerCase())) return title;
  const rest = title.slice(m[0].length), named = (who: string) => (FULL[body] || [body]).some((b) => src.includes(`${who} ${b}`.toLowerCase()));
  // a governor is always the state's own, unless the story is about another state's
  if (/^Gov/.test(body)) return Object.keys(PLACES).some((o) => o !== state && !state.includes(o) && named(o)) ? title : `${state} ${body}${rest}`;
  const st = named(state), us = body === "Supreme Court" && (named("U.S.") || named("United States") || named("US"));
  if (st === us) return title; // neither, or both: not ours to guess
  return `${us ? "U.S." : state} ${body}${rest}`;
}
