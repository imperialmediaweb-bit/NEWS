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

/** Drawing happens in its own process with the lowest priority, so readers of the papers never wait for it. */
function draw(dir: string): Promise<void> {
  return new Promise((ok, no) => {
    const p = spawn("nice", ["-n", "19", "node", "--max-old-space-size=300", path.join(process.cwd(), "scripts", "reel-render.mjs"), dir],
      { stdio: ["ignore", "ignore", "pipe"], detached: true, env: { ...process.env, NODE_OPTIONS: "", UV_THREADPOOL_SIZE: "1" } });
    let err = ""; p.stderr.on("data", (d) => { err = (err + d).slice(-700); });
    // the whole group, so a stuck video tool stops as well
    const t = setTimeout(() => { try { process.kill(-p.pid!, "SIGKILL"); } catch { /* already gone */ } }, 8 * 60000);
    p.on("error", (e) => { clearTimeout(t); no(e); });
    p.on("close", (code) => { clearTimeout(t); if (code === 0) ok(); else no(new Error(`drawing ${code}: ${err}`)); });
  });
}

/** The finished video (1080x1920) and its cover picture. */
export async function renderReel(slug: string, s: ReelScript, photos: (ReelPhoto | null)[]): Promise<{ mp4: Buffer; cover: Buffer; seconds: number }> {
  const dir = await mkdtemp(path.join(tmpdir(), "reel-")), f = (n: string) => path.join(dir, n);
  try {
    const sound: Buffer[] = [], frames: number[] = [];
    for (let i = 0; i < s.lines.length; i++) {
      const pcm = await speak(s.lines[i].say), last = i === s.lines.length - 1;
      const n = Math.ceil((pcm.length / 2 / RATE + (last ? 1.1 : 0.12)) * FPS), padded = Buffer.alloc(Math.round((n / FPS) * RATE) * 2);
      pcm.copy(padded, 0, 0, Math.min(pcm.length, padded.length)); sound.push(padded); frames.push(n);
    }
    await writeFile(f("voice.pcm"), Buffer.concat(sound));
    const list = await Promise.all(photos.map(async (p, i) => (p ? (await writeFile(f(`p${i}.bin`), p.buf), { file: `p${i}.bin`, x: p.x, y: p.y }) : null)));
    const logo = await readFile(path.join(process.cwd(), "public", "logos", `${slug}.svg`), "utf8");
    await writeFile(f("job.json"), JSON.stringify({ logo, accent: sites[slug]?.accent || "#C74A26", cover: s.cover, lines: s.lines, photos: list, frames }));
    await draw(dir);
    return { mp4: await readFile(f("out.mp4")), cover: await readFile(f("cover.jpg")), seconds: Math.round((frames.reduce((a, b) => a + b, 0) / FPS) * 10) / 10 };
  } finally { await rm(dir, { recursive: true, force: true }).catch(() => null); }
}
