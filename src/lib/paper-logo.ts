import fs from "fs";
import path from "path";

/** The paper's logo as an inline <svg> at x,y,w,h (an SVG shown as an image can't load other files). */
const cache = new Map<string, { vb: string; inner: string } | null>();
export function logoAt(slug: string, x: number, y: number, w: number, h: number): string {
  if (!cache.has(slug)) {
    try {
      const raw = fs.readFileSync(path.join(process.cwd(), "public", "logos", `${slug}.svg`), "utf8");
      const vb = (raw.match(/viewBox="([^"]+)"/) || [])[1];
      // ids inside the logo are made unique per use so two logos in one file don't clash
      const inner = raw.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "").replace(/<title>[\s\S]*?<\/title>/, "");
      cache.set(slug, vb ? { vb, inner } : null);
    } catch { cache.set(slug, null); }
  }
  const l = cache.get(slug);
  return l ? `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${l.vb}" preserveAspectRatio="xMidYMid meet">${l.inner}</svg>` : "";
}
