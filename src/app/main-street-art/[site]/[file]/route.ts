import { paintedArt } from "@/lib/main-street";

export const runtime = "nodejs";
const WIDTHS = [360, 720, 1536];

/** /main-street-art/{site}/{name}-{width}.webp?v=1: a Main Street drawing in the paper's colours. */
export async function GET(_: Request, { params }: { params: { site: string; file: string } }) {
  const m = params.file.match(/^([a-z0-9-]+)-(\d+)\.webp$/);
  if (!m || !WIDTHS.includes(+m[2])) return new Response("Not found", { status: 404 });
  const img = await paintedArt(params.site, m[1], +m[2]);
  if (!img) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(img), { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable" } });
}
