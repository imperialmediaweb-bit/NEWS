import { searchOpenverse, REAL_PHOTO_SUBJECT } from "./free-images";
import { srcHash } from "./image-store";
import { PLACES } from "./relevance";
import { TEAMS } from "./google-news";
import { STATE_FACTS } from "@/config/state-data";
import allCounties from "@/config/counties/us-counties.json";

interface ImageResult {
  url: string;
  alt: string;
  credit: string;
}

const imageCache = new Map<string, ImageResult | null>();

/**
 * One of the first results the paper doesn't use yet (random among up to 5, so two stories with
 * the same query don't get the same photo). Without `avoid`, any of the first 5.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function freshOf(list: any[], urlOf: (x: any) => string, avoid?: Set<string>): any {
  const ok = list.filter((x) => urlOf(x) && !avoid?.has(srcHash(urlOf(x)))).slice(0, 5);
  return ok[Math.floor(Math.random() * ok.length)];
}

async function searchPixabay(query: string, avoid?: Set<string>): Promise<ImageResult | null> {
  const apiKey = process.env.PIXABAY_API_KEY;
  if (!apiKey) return null;

  const url = `https://pixabay.com/api/?key=${apiKey}&q=${encodeURIComponent(query)}&image_type=photo&orientation=horizontal&min_width=1200&per_page=15&safesearch=true`;
  const res = await fetch(url);
  if (!res.ok) return null;

  const data = await res.json();
  const hit = freshOf(data.hits || [], (h) => h.webformatURL || h.largeImageURL || "", avoid);
  if (!hit) return null;

  return {
    url: hit.webformatURL || hit.largeImageURL,
    alt: query,
    credit: `Photo by ${hit.user} on Pixabay`,
  };
}

export async function searchPexels(query: string, avoid?: Set<string>): Promise<ImageResult | null> {
  const apiKey = process.env.PEXELS_API_KEY;
  if (!apiKey) return null;

  const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&orientation=landscape&size=large&per_page=15`;
  const res = await fetch(url, {
    headers: { Authorization: apiKey },
  });
  if (!res.ok) return null;

  const data = await res.json();
  const photo = freshOf(data.photos || [], (x) => x.src.large || x.src.medium || x.src.original || "", avoid);
  if (!photo) return null;

  return {
    url: photo.src.large || photo.src.medium || photo.src.original,
    alt: query,
    credit: `Photo by ${photo.photographer} on Pexels`,
  };
}

async function searchUnsplash(query: string, avoid?: Set<string>): Promise<ImageResult | null> {
  const accessKey = process.env.UNSPLASH_ACCESS_KEY;
  if (!accessKey) return null;

  const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&orientation=landscape&per_page=15`;
  const res = await fetch(url, {
    headers: { Authorization: `Client-ID ${accessKey}` },
  });
  if (!res.ok) return null;

  const data = await res.json();
  const photo = freshOf(data.results || [], (x) => x.urls.small || x.urls.regular || "", avoid);
  if (!photo) return null;

  return {
    url: photo.urls.small || photo.urls.regular,
    alt: photo.alt_description || query,
    credit: `Photo by ${photo.user.name} on Unsplash`,
  };
}

type ImageProvider = (query: string, avoid?: Set<string>) => Promise<ImageResult | null>;

// Pexels & Unsplash allow hotlinking, Pixabay as fallback only
const providers: ImageProvider[] = [searchPexels, searchUnsplash, searchPixabay];

/**
 * Try a single query across all 3 providers.
 */
async function tryQuery(query: string, avoid?: Set<string>): Promise<ImageResult | null> {
  for (const provider of providers) {
    try {
      const result = await provider(query, avoid);
      if (result) return result;
    } catch {
      continue;
    }
  }
  return null;
}

/**
 * Generate progressively simpler queries from the original.
 * Example: "Rhode Island courthouse fire investigation" →
 *   1. "Rhode Island courthouse fire investigation"
 *   2. "courthouse fire investigation"
 *   3. "courthouse fire"
 *   4. category fallback
 */
function buildQueryCascade(query: string, category?: string): string[] {
  const queries: string[] = [query];

  const words = query.split(/\s+/);

  // Remove state names if present (first 1-2 words often are)
  if (words.length > 3) {
    // Try without first word (often state name)
    queries.push(words.slice(1).join(" "));
  }

  // Try just the core (last 2-3 words)
  if (words.length > 3) {
    queries.push(words.slice(-3).join(" "));
  }
  if (words.length > 2) {
    queries.push(words.slice(-2).join(" "));
  }

  // Category-specific fallback images that always return results
  if (category) {
    const categoryFallbacks: Record<string, string> = {
      "local-news": "city skyline newspaper",
      "us-news": "american flag capitol",
      politics: "capitol building government",
      sports: "stadium sports arena",
      entertainment: "movie theater entertainment",
      celebrity: "red carpet celebrity",
      technology: "technology computer modern",
      "world-news": "globe world map",
      lifestyle: "healthy lifestyle wellness",
      crime: "police law enforcement",
      business: "business office finance",
      opinion: "newspaper editorial desk",
    };
    const fallback = categoryFallbacks[category];
    if (fallback && !queries.includes(fallback)) {
      queries.push(fallback);
    }
  }

  // Ultimate fallback
  queries.push("breaking news newspaper");

  return queries;
}

/**
 * Search for an image using progressive query simplification.
 * 1. Try the exact suggested query across all providers
 * 2. If no results, simplify the query (remove state, reduce words)
 * 3. If still nothing, use a category-specific generic query
 * 4. Last resort: generic "news" image
 *
 * Always returns an image — never null.
 */
/** The state's team a headline names (the full name, or a nickname of three letters or more). */
function teamIn(title: string, state: string): string | null {
  const t = title.toLowerCase();
  const teams = (TEAMS[state] || STATE_FACTS[state]?.teams || []).filter((x) => x.length >= 4).sort((a, b) => b.length - a.length);
  for (const team of teams) {
    const esc = team.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`\\b${esc}\\b`).test(t)) return team;
  }
  return null;
}

/** The town or county of the state a headline names, longest names first. */
function placeOf(title: string, state: string): string | null {
  const t = title.toLowerCase();
  const counties = ((allCounties as Record<string, string[]>)[state] || []).map((c) => `${c} ${state === "Louisiana" ? "parish" : "county"}`.toLowerCase());
  const names = (PLACES[state] || []).concat(counties).sort((a, b) => b.length - a.length);
  for (const n of names) {
    const esc = n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`\\b${esc}\\b(?!\\s+(county|parish|christian|university|college|elementary|isd))`).test(t)) return n;
  }
  return null;
}

export async function findImage(
  query: string,
  category?: string,
  ctx?: { title?: string; state?: string; avoid?: Set<string> }
): Promise<ImageResult | null> {
  // photos the paper already shows (see usedPhotos); when the town has none left, the story's
  // own subject is used instead of repeating a town photo
  const avoid = ctx?.avoid;
  if (!query && !category) return null;

  // 1. A real photo of the place the story is about (Wikimedia, Flickr CC)
  // 2. For storms, fires, quakes, launches and landmarks, a real photo of the subject
  // Both free-licence, with the credit printed under the article.
  if (ctx?.title && ctx.state) {
    // sports stories: the team (or its venue) first, never a random picture of the town
    const team = teamIn(ctx.title, ctx.state);
    const sports = (category || "").toLowerCase().includes("sport");
    if (team) {
      const t = await searchOpenverse(team, "wikimedia,flickr", avoid);
      if (t) return t;
    }
    const place = sports ? null : placeOf(ctx.title, ctx.state);
    if (place) {
      // the town itself: skyline, downtown, landmarks (people and archive photos are filtered out)
      const real = await searchOpenverse(`${place} ${ctx.state} downtown`, "wikimedia,flickr", avoid) || await searchOpenverse(`${place} ${ctx.state}`, "wikimedia,flickr", avoid);
      if (real) return real;
    }
    if (REAL_PHOTO_SUBJECT.test(`${ctx.title} ${query}`)) {
      const subject = await searchOpenverse(query, undefined, avoid);
      if (subject) return subject;
    }
  }

  // Check cache with category context
  const cacheKey = `${query}|${category || ""}`;
  const cached = avoid ? undefined : imageCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const queries = buildQueryCascade(query || "news", category);

  for (const q of queries) {
    // Skip empty queries
    if (!q.trim()) continue;

    const result = await tryQuery(q.trim(), avoid);
    if (result) {
      // Use original query as alt text, not the simplified one
      result.alt = query || category || "News image";
      if (!avoid) imageCache.set(cacheKey, result);
      return result;
    }
  }

  if (!avoid) imageCache.set(cacheKey, null);
  return null;
}

/**
 * Clear the image cache (call between batches if needed)
 */
export function clearImageCache(): void {
  imageCache.clear();
}
