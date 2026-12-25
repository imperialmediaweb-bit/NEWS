import pool from "@/lib/db";
import mockups from "@/config/mockup-design.json";
import { sites } from "@/config/sites";

/**
 * Artwork for the owner kit, made once per paper by OpenAI's image model in the paper's own colours
 * (decoration only: frames, ornaments, a seal; never text or a QR code, which an image model gets
 * wrong). Our exact text, the logo and a real QR code are laid on top. Stored in R2.
 */
export const KIT_PIECES = {
  window: { size: "1024x1536", brief: "a premium storefront window decal for a business that is verified by the state's newspaper" },
  car: { size: "1536x1024", brief: "a premium vehicle magnet / rear-window decal for a local business verified by the state's newspaper" },
  social: { size: "1024x1024", brief: "a premium square social media post announcing a local business verified by the state's newspaper" },
  certificate: { size: "1536x1024", brief: "a premium official certificate of verification from a respected American state newspaper, on fine paper" },
} as const;
export type KitPiece = keyof typeof KIT_PIECES;

let ready: Promise<unknown> | null = null;
export const kitSchema = () => (ready ??= pool.query(`CREATE TABLE IF NOT EXISTS kit_art (site_slug VARCHAR(100) NOT NULL, piece VARCHAR(20) NOT NULL, url TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (site_slug, piece))`).catch(() => { ready = null; }));

export function kitPrompt(siteSlug: string, piece: KitPiece): string {
  const m = (mockups as Record<string, { ink: string; acc: string; detail: string; capital?: string }>)[siteSlug];
  const site = sites[siteSlug];
  const ink = m?.ink || "#14213d", acc = m?.acc || "#b91c1c", metal = m?.detail || "gold";
  const layout = piece === "certificate"
    ? "Warm ivory parchment with a fine texture. An ornate double border and engraved corner flourishes. A large embossed metallic seal with a laurel wreath and a ribbon at the bottom centre, completely blank. The whole middle is calm, plain parchment for text."
    : piece === "car"
    ? "Landscape. Rich deep background in the main colour with elegant engraved line work, a thin metallic frame and a subtle skyline silhouette of " + (m?.capital || site?.city || "the state capital") + " along the bottom edge. Leave the left 40% and the upper right area calm and plain for content."
    : piece === "social"
    ? "Square. A rich, festive but classy background in the main colour with soft light rays, engraved ornaments in the corners and confetti-like metallic sparkles at the edges. The large centre area is calm and plain for content."
    : "Portrait. An elegant frame in the main colour with engraved art-deco ornaments and metallic accents, a small laurel crest at the top centre (blank), and a subtle skyline silhouette of " + (m?.capital || site?.city || "the state capital") + " along the bottom edge. The large centre area is calm and plain for content.";
  return `Design ${KIT_PIECES[piece].brief} for ${site?.name || "a state newspaper"} in ${site?.state || "the United States"}.
Colour palette: main colour ${ink}, accent colour ${acc}, metallic accents in ${metal}. Classic American newspaper elegance: engraved, refined, premium print quality, not cartoonish, not clip-art.
${layout}
Absolutely no text, no letters, no numbers, no words, no logos, no QR codes, no fake writing anywhere. Flat front view, fills the canvas edge to edge, no mockup photo, no hands, no frame shadow.`;
}

/** Ask OpenAI for one piece and keep it in R2. */
export async function makeKitArt(siteSlug: string, piece: KitPiece, quality = "medium"): Promise<string> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("OPENAI_API_KEY not set");
  const res = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: process.env.KIT_IMAGE_MODEL || "gpt-image-2.5-flare", prompt: kitPrompt(siteSlug, piece), size: KIT_PIECES[piece].size, quality, n: 1 }),
  });
  const j = (await res.json().catch(() => ({}))) as { data?: Array<{ b64_json?: string }>; error?: { message?: string } };
  const b64 = j.data?.[0]?.b64_json;
  if (!res.ok || !b64) throw new Error(j.error?.message || `OpenAI ${res.status}`);
  const sharp = (await import("sharp")).default;
  const jpg = await sharp(Buffer.from(b64, "base64")).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
  const { r2Put, r2Url } = await import("@/lib/r2");
  const k = `kit-art/${siteSlug}/${piece}-${Date.now().toString(36)}.jpg`;
  await r2Put(k, new Uint8Array(jpg), "image/jpeg");
  await kitSchema();
  await pool.query(`INSERT INTO kit_art (site_slug, piece, url) VALUES ($1,$2,$3) ON CONFLICT (site_slug, piece) DO UPDATE SET url = EXCLUDED.url, created_at = now()`, [siteSlug, piece, r2Url(k)]);
  return r2Url(k);
}

const urls = new Map<string, { url: string | null; at: number }>();
export async function kitArtUrl(siteSlug: string, piece: KitPiece): Promise<string | null> {
  const k = `${siteSlug}:${piece}`, hit = urls.get(k);
  if (hit && Date.now() - hit.at < 10 * 60e3) return hit.url;
  await kitSchema();
  const { rows } = await pool.query<{ url: string }>(`SELECT url FROM kit_art WHERE site_slug = $1 AND piece = $2`, [siteSlug, piece]).catch(() => ({ rows: [] as { url: string }[] }));
  let url = rows[0]?.url || null;
  // no art of its own: the template (Georgia's set) recoloured to this paper's colours, made once and kept
  if (!url && siteSlug !== TEMPLATE_SITE) url = await (piece === "certificate" ? certificateArt(siteSlug) : templateArt(siteSlug, piece)).catch((e) => { console.error("[kit-art] template", e); return null; });
  urls.set(k, { url, at: Date.now() });
  return url;
}

const TEMPLATE_SITE = process.env.KIT_TEMPLATE_SITE || "georgia-express";
const making = new Map<string, Promise<string | null>>();
const hueOf = (h: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const M = Math.max(r, g, b), m = Math.min(r, g, b);
  if (M === m) return 0;
  const d = M - m, x = M === r ? (g - b) / d + (g < b ? 6 : 0) : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return x * 60;
};
function templateArt(siteSlug: string, piece: KitPiece): Promise<string | null> {
  const key = `${siteSlug}:${piece}`;
  if (!making.has(key)) making.set(key, (async () => {
    const { rows } = await pool.query<{ url: string }>(`SELECT url FROM kit_art WHERE site_slug = $1 AND piece = $2`, [TEMPLATE_SITE, piece]);
    const tm = (mockups as Record<string, { ink: string }>)[TEMPLATE_SITE], me = (mockups as Record<string, { ink: string }>)[siteSlug];
    if (!rows[0] || !tm || !me) return null;
    const r = await fetch(rows[0].url, { signal: AbortSignal.timeout(15000) });
    if (!r.ok) return null;
    const sharp = (await import("sharp")).default;
    const hue = Math.round((hueOf(me.ink) - hueOf(tm.ink) + 360) % 360);
    const jpg = await sharp(Buffer.from(await r.arrayBuffer())).modulate({ hue }).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
    const { r2Put, r2Url } = await import("@/lib/r2");
    const k = `kit-art/${siteSlug}/${piece}-tpl-${Date.now().toString(36)}.jpg`;
    await r2Put(k, new Uint8Array(jpg), "image/jpeg");
    await pool.query(`INSERT INTO kit_art (site_slug, piece, url) VALUES ($1,$2,$3) ON CONFLICT (site_slug, piece) DO NOTHING`, [siteSlug, piece, r2Url(k)]);
    return r2Url(k);
  })().finally(() => making.delete(key)));
  return making.get(key)!;
}

/** The artwork as a data: URI, for SVG files that must carry their own pictures. */
const datas = new Map<string, string>();
export async function kitArtData(siteSlug: string, piece: KitPiece): Promise<string | null> {
  const url = await kitArtUrl(siteSlug, piece);
  if (!url) return null;
  if (datas.has(url)) return datas.get(url)!;
  const r = await fetch(url, { signal: AbortSignal.timeout(10000) }).catch(() => null);
  if (!r?.ok) return null;
  const d = `data:image/jpeg;base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}`;
  datas.set(url, d);
  return d;
}

/** The shared certificate background with its blue parts (frame, corners) turned to this paper's colour; gold stays gold. */
function certificateArt(siteSlug: string): Promise<string | null> {
  const key = `${siteSlug}:certificate`;
  if (!making.has(key)) making.set(key, (async () => {
    const me = (mockups as Record<string, { ink: string }>)[siteSlug];
    if (!me) return null;
    const sharp = (await import("sharp")).default;
    const path = (await import("path")).default;
    const { data, info } = await sharp(path.join(process.cwd(), "public", "certificate-bg.jpg")).raw().toBuffer({ resolveWithObject: true });
    const hsl = (r: number, g: number, b: number) => {
      r /= 255; g /= 255; b /= 255;
      const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2;
      if (M === m) return [0, 0, l];
      const d = M - m, s = l > 0.5 ? d / (2 - M - m) : d / (M + m);
      const h = (M === r ? (g - b) / d + (g < b ? 6 : 0) : M === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
      return [h, s, l];
    };
    const rgb = (h: number, s: number, l: number) => {
      const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
      const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
      return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
    };
    const [th, ts] = hsl(...(([1, 3, 5].map((i) => parseInt(me.ink.slice(i, i + 2), 16))) as [number, number, number]));
    const out = Buffer.from(data);
    for (let i = 0; i < out.length; i += info.channels) {
      const [h, s, l] = hsl(out[i], out[i + 1], out[i + 2]);
      if (h > 170 && h < 280 && s > 0.04 && l < 0.85) {
        const [r, g, b] = rgb(th, Math.min(1, s * (ts / 0.8 + 0.2)), l);
        out[i] = r; out[i + 1] = g; out[i + 2] = b;
      }
    }
    const jpg = await sharp(out, { raw: info }).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
    const { r2Put, r2Url } = await import("@/lib/r2");
    const k = `kit-art/${siteSlug}/certificate-tpl-${Date.now().toString(36)}.jpg`;
    await r2Put(k, new Uint8Array(jpg), "image/jpeg");
    await pool.query(`INSERT INTO kit_art (site_slug, piece, url) VALUES ($1,$2,$3) ON CONFLICT (site_slug, piece) DO NOTHING`, [siteSlug, "certificate", r2Url(k)]);
    return r2Url(k);
  })().finally(() => making.delete(key)));
  return making.get(key)!;
}
