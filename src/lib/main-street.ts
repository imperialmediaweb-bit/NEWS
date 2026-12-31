import sharp from "sharp";
import path from "path";
import os from "os";
import { mkdir, readFile, writeFile } from "fs/promises";
import { mockupOf } from "@/config/design-cfg";

/**
 * The "Main Street" drawings of the directory. One set of pictures for every paper: they are
 * drawn with navy paint and red awnings, and repainted here in the paper's own two colours.
 */
type HSL = [number, number, number];
const hsl = (r: number, g: number, b: number): HSL => {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
};
const rgb = ([h, s, l]: HSL): HSL => {
  const a = s * Math.min(l, 1 - l), f = (n: number) => { const k = (n + h / 30) % 12; return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); };
  return [f(0), f(8), f(4)];
};
const hex = (c: string): HSL => { const n = parseInt(c.slice(1), 16); return hsl(n >> 16, (n >> 8) & 255, n & 255); };
const ramp = (x: number, a: number, b: number) => Math.max(0, Math.min(1, (x - a) / (b - a)));

/** Repaints in place: navy becomes `ink`, red becomes `acc`. Shopfronts repaint red only on the awning, so food and flowers stay natural. */
export function repaint(px: Buffer, w: number, h: number, ch: number, ink: string, acc: string, shop: boolean) {
  const I = hex(ink), A = hex(acc);
  const li = Math.max(0.55, Math.min(1.25, I[2] / 0.19)), la = Math.max(0.75, Math.min(1.3, A[2] / 0.4));
  for (let y = 0, i = 0; y < h; y++) {
    const v = y / h, band = shop ? ramp(v, 0.2, 0.25) * (1 - ramp(v, 0.46, 0.5)) : 1;
    for (let x = 0; x < w; x++, i += ch) {
      const [hu, s, l] = hsl(px[i], px[i + 1], px[i + 2]);
      const blue = v < 0.34 && shop ? ramp(hu, 150, 185) * (1 - ramp(hu, 300, 330)) * ramp(s, 0.01, 0.04) : ramp(hu, 192, 206) * (1 - ramp(hu, 262, 280)) * ramp(s, 0.14, 0.32);
      const red = band * (hu > 180 ? ramp(hu, 328, 342) : 1 - ramp(hu, 11, 17)) * ramp(s, 0.32, 0.5) * ramp(l, 0.06, 0.14);
      const t = Math.max(blue, red); if (t < 0.02) continue;
      // yellows turn green when darkened: keep them amber
      const ah = A[0] > 34 && A[0] < 62 ? A[0] - 7 * (1 - Math.min(1, l * la / 0.6)) : A[0];
      const c = blue >= red ? rgb([I[0], I[1] * Math.min(1, s / 0.6), Math.min(0.96, l * li)]) : rgb([ah, A[1] * Math.min(1, s / 0.6), Math.min(0.92, l * la)]);
      for (let k = 0; k < 3; k++) px[i + k] = px[i + k] * (1 - t) + c[k] * t;
    }
  }
}

const CACHE = path.join(os.tmpdir(), "main-street");
export async function paintedArt(site: string, name: string, width: number): Promise<Buffer | null> {
  const m = mockupOf(site); if (!m) return null;
  const file = path.join(CACHE, `${site}-${name}-${width}-q68.webp`);
  const hit = await readFile(file).catch(() => null); if (hit) return hit;
  const src = await readFile(path.join(process.cwd(), "public/main-street", `${name}.webp`)).catch(() => null); if (!src) return null;
  const { data, info } = await sharp(src).resize({ width, withoutEnlargement: true }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  repaint(data, info.width, info.height, info.channels, m.ink, m.acc, !/^(hero|town|vacant)/.test(name));
  const out = await sharp(data, { raw: { width: info.width, height: info.height, channels: 3 } }).webp({ quality: 68, effort: 5 }).toBuffer();
  await mkdir(CACHE, { recursive: true }).then(() => writeFile(file, out)).catch(() => {});
  return out;
}
