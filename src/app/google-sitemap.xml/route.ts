import { NextRequest, NextResponse } from "next/server";
import { getSiteByDomain } from "@/config/sites";
import { GOOGLE_FOCUS, picksOf } from "@/lib/google-focus";

/**
 * The short list sent to Google only (Search Console), on the papers of the
 * Google test: the best local stories and the pages that sell. The full
 * sitemaps stay as they are for everybody.
 */
export const dynamic = "force-dynamic";

const PAGES = ["", "/local-stories", "/press-release", "/press-release-cost", "/sponsored-posts", "/all-50-states", "/advertise", "/promote", "/submit", "/agency-plans", "/get-recommended-by-chatgpt", "/directory", "/directory/join", "/guides"];
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function GET(req: NextRequest) {
  const site = getSiteByDomain((req.headers.get("host") || "").split(":")[0].replace("www.", ""));
  if (!site || !GOOGLE_FOCUS.has(site.slug)) return new NextResponse("Not found", { status: 404 });
  const base = `https://${site.domain}`;
  const urls = PAGES.map((p) => `<url><loc>${base}${p || "/"}</loc></url>`)
    .concat((await picksOf(site.slug, true)).map((p) => `<url><loc>${esc(base + p.path)}</loc><lastmod>${p.published_at}</lastmod></url>`));
  return new NextResponse(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>`, {
    headers: { "Content-Type": "application/xml", "Cache-Control": "public, max-age=900, s-maxage=3600" },
  });
}
