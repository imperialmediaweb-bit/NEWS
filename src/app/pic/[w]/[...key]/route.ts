import { createHash } from "crypto";
import { mkdir, readFile, rename, writeFile } from "fs/promises";
import os from "os";
import path from "path";
import sharp from "sharp";
import { PIC_WIDTHS } from "@/lib/pic";

export const runtime = "nodejs";
const DIR = path.join(os.tmpdir(), "pic");
const KEY = /^(listing-photos|listing-logos|directory)\/[A-Za-z0-9._/-]+\.(jpe?g|png|webp)$/i;

/** /pic/{width}/{key}: one of our own stored business pictures as a small WebP, made once and kept on disk. */
export async function GET(_: Request, { params }: { params: { w: string; key: string[] } }) {
  const w = Number(params.w), key = params.key.join("/");
  if (!PIC_WIDTHS.includes(w) || !KEY.test(key) || key.includes("..")) return new Response("Not found", { status: 404 });
  const src = `https://img.texasexpres.com/${key}`;
  const file = path.join(DIR, `${createHash("sha1").update(`${w}/${key}`).digest("hex")}.webp`);
  let out: Uint8Array | null = await readFile(file).catch(() => null);
  if (!out) {
    try {
      const r = await fetch(src, { signal: AbortSignal.timeout(12000), cache: "no-store" });
      if (r.status === 404) return new Response("Not found", { status: 404 });
      if (!r.ok) throw new Error(String(r.status));
      out = await sharp(Buffer.from(await r.arrayBuffer())).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: 76 }).toBuffer();
    } catch {
      return new Response(null, { status: 302, headers: { Location: src, "Cache-Control": "no-store" } });
    }
    const tmp = `${file}.${process.pid}.${Date.now()}`;
    await mkdir(DIR, { recursive: true }).then(() => writeFile(tmp, out!)).then(() => rename(tmp, file)).catch(() => {});
  }
  return new Response(new Uint8Array(out), { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable" } });
}
