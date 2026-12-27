import { ImageResponse } from "next/og";
import { spawn } from "child_process";
import { mkdtemp, readFile, rm, writeFile } from "fs/promises";
import { tmpdir } from "os";
import path from "path";
import { sites } from "@/config/sites";
import type { ReelPhoto } from "./photos";
import type { ReelScript } from "./script";

const RATE = 24000, FPS = 30;

/** One line in the American voice, as raw 16-bit mono sound. */
async function speak(text: string): Promise<Buffer> {
  const key = process.env.AZURE_SPEECH_KEY, region = process.env.AZURE_SPEECH_REGION || "northeurope";
  if (!key) throw new Error("AZURE_SPEECH_KEY not set");
  const esc = text.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]!));
  const r = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: "POST", signal: AbortSignal.timeout(30000),
    headers: { "Ocp-Apim-Subscription-Key": key, "Content-Type": "application/ssml+xml", "X-Microsoft-OutputFormat": "raw-24khz-16bit-mono-pcm", "User-Agent": "reels" },
    body: `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='en-US'><voice name='${process.env.REEL_VOICE || "en-US-AndrewNeural"}'><prosody rate='+4%'>${esc}</prosody></voice></speak>`,
  });
  if (!r.ok) throw new Error(`voice ${r.status} ${(await r.text()).slice(0, 120)}`);
  const b = Buffer.from(await r.arrayBuffer());
  if (b.length < RATE) throw new Error("voice came back empty");
  return b;
}

const FONT = (w: number) => fetch(`https://cdn.jsdelivr.net/npm/@fontsource/inter@5.0.0/files/inter-latin-${w}-normal.woff`).then((r) => { if (!r.ok) throw new Error(`font ${r.status}`); return r.arrayBuffer(); });
let fonts: Promise<ArrayBuffer[]> | null = null;
const loadFonts = () => (fonts ??= Promise.all([FONT(500), FONT(800), FONT(900)]).catch((e) => { fonts = null; throw e; }));

/** The words over one picture: logo, caption with the marked words in yellow, headline on the first one. */
async function overlay(slug: string, say: string, mark?: string, cover?: string): Promise<Buffer> {
  const [f5, f8, f9] = await loadFonts();
  const logo = await readFile(path.join(process.cwd(), "public", "logos", `${slug}.svg`), "utf8");
  const box = (logo.match(/viewBox="([^"]+)"/)?.[1] || "0 0 560 168").split(/\s+/).map(Number);
  const lh = Math.min(120, Math.round((330 * box[3]) / box[2]));
  const at = mark ? say.indexOf(mark) : -1;
  // each word is its own piece so the line can wrap; words inside the mark are yellow
  const words: { w: string; y: boolean }[] = []; let pos = 0;
  for (const w of say.split(" ")) { words.push({ w, y: at >= 0 && pos >= at && pos < at + mark!.length }); pos += w.length + 1; }
  const img = new ImageResponse(
    (
      <div style={{ width: 1080, height: 1920, display: "flex", position: "relative", fontFamily: "Inter", color: "#fff", backgroundImage: "linear-gradient(180deg, rgba(0,0,0,.4) 0%, rgba(0,0,0,0) 16%, rgba(0,0,0,0) 45%, rgba(0,0,0,.72) 74%, rgba(0,0,0,.8) 100%)" }}>
        <div style={{ position: "absolute", top: 150, left: 60, display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
        <div style={{ display: "flex", background: "#fff", padding: "18px 26px", borderRadius: 14 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="" src={`data:image/svg+xml;base64,${Buffer.from(logo).toString("base64")}`} width={Math.round((lh * box[2]) / box[3])} height={lh} />
        </div>
        {cover ? <div style={{ marginTop: 34, display: "flex", flexDirection: "column", background: sites[slug]?.accent || "#C74A26", padding: "20px 30px 26px", fontSize: coverLines(cover).some((x) => x.length > 13) ? 88 : coverLines(cover).length > 2 ? 104 : 120, fontWeight: 900, lineHeight: 1.02, letterSpacing: -3 }}>{coverLines(cover).map((x, i) => <span key={i}>{x}</span>)}</div> : null}
        </div>
        <div style={{ position: "absolute", left: 60, bottom: 470, width: 880, display: "flex", flexWrap: "wrap", fontSize: say.length > 95 ? 58 : 66, fontWeight: 800, lineHeight: 1.18, letterSpacing: -1 }}>
          {words.map((x, i) => <span key={i} style={{ marginRight: 17, color: x.y ? "#ffd45c" : "#fff", textShadow: "0 3px 12px rgba(0,0,0,.65)" }}>{x.w}</span>)}
        </div>
        <div style={{ position: "absolute", left: 60, bottom: 400, display: "flex", fontSize: 28, fontWeight: 500, color: "rgba(255,255,255,.88)" }}>Stock photo</div>
      </div>
    ),
    { width: 1080, height: 1920, fonts: [{ name: "Inter", data: f5, weight: 500 }, { name: "Inter", data: f8, weight: 800 }, { name: "Inter", data: f9, weight: 900 }] });
  return Buffer.from(await img.arrayBuffer());
}

function ffmpeg(args: string[], ms = 180000): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const bin = process.env.FFMPEG_PATH || (require("@ffmpeg-installer/ffmpeg") as { path: string }).path;
  return new Promise((ok, no) => {
    // low priority and two threads: readers of the site come first
    const p = spawn("nice", ["-n", "15", bin, "-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: ["ignore", "ignore", "pipe"] });
    let err = ""; p.stderr.on("data", (d) => { err = (err + d).slice(-600); });
    const t = setTimeout(() => p.kill("SIGKILL"), ms);
    p.on("error", (e) => { clearTimeout(t); no(e); });
    p.on("close", (code) => { clearTimeout(t); if (code === 0) ok(); else no(new Error(`ffmpeg ${code}: ${err}`)); });
  });
}

/** A 9:16 cut around the subject, which sits a little above the middle so the caption does not cover it. */
async function crop(p: ReelPhoto, zoom: number): Promise<Buffer> {
  const sharp = (await import("sharp")).default;
  const up = await sharp(p.buf).rotate().toBuffer({ resolveWithObject: true }), W = up.info.width, H = up.info.height;
  const h = Math.floor(Math.min(H, (W * 16) / 9) / zoom), w = Math.floor((h * 9) / 16);
  const left = Math.round(Math.min(W - w, Math.max(0, W * (p.x ?? 0.5) - w / 2))), top = Math.round(Math.min(H - h, Math.max(0, H * (p.y ?? 0.5) - h * 0.42)));
  return sharp(up.data).extract({ left, top, width: w, height: h }).resize(1620, 2880).jpeg({ quality: 90 }).toBuffer();
}

/** The headline in one to three even lines. */
function coverLines(t: string): string[] {
  const out: string[] = [];
  for (const w of t.split(" ")) { const i = out.length - 1; if (i >= 0 && (out[i] + " " + w).length <= 13) out[i] += " " + w; else out.push(w); }
  return out;
}

/** The finished video (1080x1920) and its cover picture. */
export async function renderReel(slug: string, s: ReelScript, photos: (ReelPhoto | null)[]): Promise<{ mp4: Buffer; cover: Buffer; seconds: number }> {
  const dir = await mkdtemp(path.join(tmpdir(), "reel-"));
  const f = (n: string) => path.join(dir, n);
  try {
    const sharp = (await import("sharp")).default;
    const good = photos.filter(Boolean) as ReelPhoto[];
    const sound: Buffer[] = []; const frames: number[] = [];
    for (let i = 0; i < s.lines.length; i++) {
      const pcm = await speak(s.lines[i].say), last = i === s.lines.length - 1;
      const n = Math.ceil((pcm.length / 2 / RATE + (last ? 1.1 : 0.12)) * FPS), padded = Buffer.alloc(Math.round((n / FPS) * RATE) * 2);
      pcm.copy(padded, 0, 0, Math.min(pcm.length, padded.length)); sound.push(padded); frames.push(n);
    }
    await writeFile(f("voice.pcm"), Buffer.concat(sound));
    let cover = Buffer.alloc(0), prev: ReelPhoto | null = null, spare = 0;
    for (let i = 0; i < s.lines.length; i++) {
      // a line without its own photo borrows another one, closer up, never the one just shown
      let p = photos[i]; const own = !!p;
      if (!p) { p = good[spare++ % good.length]; if (p === prev) p = good[spare++ % good.length]; }
      prev = p;
      const bg = await crop(p, own ? 1 : 1.35);
      const ov = await overlay(slug, s.lines[i].say, s.lines[i].mark, i === 0 ? s.cover : undefined);
      if (i === 0) cover = Buffer.from(await sharp(bg).resize(1080, 1920).composite([{ input: ov }]).jpeg({ quality: 86 }).toBuffer());
      await writeFile(f(`b${i}.jpg`), bg); await writeFile(f(`o${i}.png`), ov);
      const n = frames[i], z = i % 2 ? `1.07-0.07*on/${n}` : `1+0.07*on/${n}`;
      await ffmpeg(["-i", f(`b${i}.jpg`), "-i", f(`o${i}.png`), "-filter_complex", `[0]zoompan=z='${z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${n}:s=1080x1920:fps=${FPS}[b];[b][1]overlay,format=yuv420p[v]`, "-map", "[v]", "-frames:v", String(n), "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-threads", "2", f(`s${i}.mp4`)]);
    }
    await writeFile(f("list.txt"), s.lines.map((_, i) => `file 's${i}.mp4'`).join("\n"));
    await ffmpeg(["-f", "concat", "-safe", "0", "-i", f("list.txt"), "-f", "s16le", "-ar", String(RATE), "-ac", "1", "-i", f("voice.pcm"), "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-af", "loudnorm=I=-15:TP=-1.5", "-ar", "48000", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", f("out.mp4")]);
    return { mp4: await readFile(f("out.mp4")), cover, seconds: Math.round((frames.reduce((a, b) => a + b, 0) / FPS) * 10) / 10 };
  } finally { await rm(dir, { recursive: true, force: true }).catch(() => null); }
}
