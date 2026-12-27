/**
 * Draws one reel. Runs as its own low-priority process (see src/lib/reels/render.ts), because drawing
 * text and cutting pictures would otherwise hold up the readers of every paper.
 * Usage: node scripts/reel-render.mjs <folder with job.json, voice.pcm, p*.bin>  ->  out.mp4, cover.jpg
 */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const require = createRequire(import.meta.url);
const sharp = require("sharp");
sharp.concurrency(1); sharp.cache(false);
const { ImageResponse } = await import("next/dist/compiled/@vercel/og/index.node.js");
const dir = process.argv[2], f = (n) => path.join(dir, n), FPS = 30;
const job = JSON.parse(await readFile(f("job.json"), "utf8"));
const bin = process.env.FFMPEG_PATH || require("@ffmpeg-installer/ffmpeg").path;

const font = async (w) => { const r = await fetch(`https://cdn.jsdelivr.net/npm/@fontsource/inter@5.0.0/files/inter-latin-${w}-normal.woff`); if (!r.ok) throw new Error(`font ${r.status}`); return { name: "Inter", weight: w, data: await r.arrayBuffer() }; };
const fonts = await Promise.all([500, 800, 900].map(font));
const el = (type, style, children, extra = {}) => ({ type, key: null, props: { style, children, ...extra } });

function ffmpeg(args) {
  return new Promise((ok, no) => {
    const p = spawn(bin, ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: ["ignore", "ignore", "pipe"] });
    let err = ""; p.stderr.on("data", (d) => { err = (err + d).slice(-600); });
    p.on("error", no); p.on("close", (c) => (c === 0 ? ok() : no(new Error(`ffmpeg ${c}: ${err}`))));
  });
}

/** The headline in even lines. */
function coverLines(t) {
  const out = [];
  for (const w of t.split(" ")) { const i = out.length - 1; if (i >= 0 && (out[i] + " " + w).length <= 13) out[i] += " " + w; else out.push(w); }
  return out;
}

/** The words over one picture: logo, headline on the first one, caption with the marked words in yellow. */
async function overlay(say, mark, cover, low) {
  const box = (job.logo.match(/viewBox="([^"]+)"/)?.[1] || "0 0 560 168").split(/\s+/).map(Number);
  const lh = Math.min(120, Math.round((330 * box[3]) / box[2])), at = mark ? say.indexOf(mark) : -1;
  let pos = 0;
  const words = say.split(" ").map((w, i) => { const y = at >= 0 && pos >= at && pos < at + mark.length; pos += w.length + 1; return { ...el("span", { marginRight: 17, color: y ? "#ffd45c" : "#fff", textShadow: "0 3px 12px rgba(0,0,0,.65)" }, w), key: String(i) }; });
  const head = cover ? coverLines(cover) : [];
  const top = [el("div", { display: "flex", background: "#fff", padding: "18px 26px", borderRadius: 14 }, [{ type: "img", key: "l", props: { src: `data:image/svg+xml;base64,${Buffer.from(job.logo).toString("base64")}`, width: Math.round((lh * box[2]) / box[3]), height: lh } }])];
  const title = cover && el("div", { alignSelf: "flex-start", ...(low ? { marginBottom: 40 } : { marginTop: 34 }), display: "flex", flexDirection: "column", background: job.accent, padding: "20px 30px 26px", fontSize: head.some((x) => x.length > 13) ? 88 : head.length > 2 ? 104 : 120, fontWeight: 900, lineHeight: 1.02, letterSpacing: -3 }, head.map((x, i) => ({ ...el("span", {}, x), key: String(i) })));
  if (title && !low) top.push(title);
  const img = new ImageResponse(el("div", { width: 1080, height: 1920, display: "flex", position: "relative", fontFamily: "Inter", color: "#fff", backgroundImage: "linear-gradient(180deg, rgba(0,0,0,.4) 0%, rgba(0,0,0,0) 16%, rgba(0,0,0,0) 45%, rgba(0,0,0,.72) 74%, rgba(0,0,0,.8) 100%)" }, [
    el("div", { position: "absolute", top: 150, left: 60, display: "flex", flexDirection: "column", alignItems: "flex-start" }, top),
    el("div", { position: "absolute", left: 60, bottom: 470, width: 960, display: "flex", flexDirection: "column", alignItems: "flex-start" }, [...(title && low ? [title] : []), el("div", { width: 880, display: "flex", flexWrap: "wrap", fontSize: say.length > 95 ? 58 : 66, fontWeight: 800, lineHeight: 1.18, letterSpacing: -1 }, words)]),
    el("div", { position: "absolute", left: 60, bottom: 400, display: "flex", fontSize: 28, fontWeight: 500, color: "rgba(255,255,255,.88)" }, "Stock photo"),
  ]), { width: 1080, height: 1920, fonts });
  return Buffer.from(await img.arrayBuffer());
}

/** A 9:16 cut around the subject, which sits a little above the middle so the caption does not cover it. */
async function crop(p, zoom) {
  const up = await sharp(await readFile(f(p.file))).rotate().toBuffer({ resolveWithObject: true }), W = up.info.width, H = up.info.height;
  const h = Math.floor(Math.min(H, (W * 16) / 9) / zoom), w = Math.floor((h * 9) / 16);
  const left = Math.round(Math.min(W - w, Math.max(0, W * (p.x ?? 0.5) - w / 2))), top = Math.round(Math.min(H - h, Math.max(0, H * (p.y ?? 0.5) - h * 0.43)));
  // where the face ends up on the screen, 0 top to 1 bottom
  const at = (H * (p.y ?? 0.5) - top) / h;
  return { bg: await sharp(up.data).extract({ left, top, width: w, height: h }).resize(1620, 2880).jpeg({ quality: 90 }).toBuffer(), at };
}

const good = job.photos.filter(Boolean);
let prev = null, spare = 0;
for (let i = 0; i < job.lines.length; i++) {
  // a line without its own photo borrows another one, closer up, never the one just shown
  let p = job.photos[i]; const own = !!p;
  if (!p) { p = good[spare++ % good.length]; if (p === prev) p = good[spare++ % good.length]; }
  prev = p;
  const { bg, at } = await crop(p, own ? 1 : 1.35), ov = await overlay(job.lines[i].say, job.lines[i].mark, i === 0 ? job.cover : undefined, at < 0.42);
  if (i === 0) await sharp(await sharp(bg).resize(1080, 1920).toBuffer()).composite([{ input: ov }]).jpeg({ quality: 86 }).toFile(f("cover.jpg"));
  await writeFile(f(`b${i}.jpg`), bg); await writeFile(f(`o${i}.png`), ov);
  const n = job.frames[i], z = i % 2 ? `1.07-0.07*on/${n}` : `1+0.07*on/${n}`;
  await ffmpeg(["-i", f(`b${i}.jpg`), "-i", f(`o${i}.png`), "-filter_complex", `[0]zoompan=z='${z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${n}:s=1080x1920:fps=${FPS}[b];[b][1]overlay,format=yuv420p[v]`, "-map", "[v]", "-frames:v", String(n), "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-threads", "1", "-filter_threads", "1", f(`s${i}.mp4`)]);
}
await writeFile(f("list.txt"), job.lines.map((_, i) => `file 's${i}.mp4'`).join("\n"));
await ffmpeg(["-f", "concat", "-safe", "0", "-i", f("list.txt"), "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", f("voice.pcm"), "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-af", "loudnorm=I=-15:TP=-1.5", "-ar", "48000", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", f("out.mp4")]);
