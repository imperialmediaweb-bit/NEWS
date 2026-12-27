import { visionJson } from "@/lib/llm-vision";

/** Free stock photos (Pexels, Pixabay), upright, each looked at before use. */
/** x, y: where the subject is, 0 to 1, so the crop keeps it */
export type ReelPhoto = { url: string; credit: string; buf: Buffer; x?: number; y?: number };
type Hit = { url: string; credit: string };

async function search(q: string): Promise<Hit[]> {
  const out: Hit[] = [], px = process.env.PEXELS_API_KEY, pb = process.env.PIXABAY_API_KEY;
  if (px) await fetch(`https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}&orientation=portrait&size=medium&per_page=10`, { headers: { Authorization: px }, signal: AbortSignal.timeout(12000) })
    .then((r) => (r.ok ? r.json() : null)).then((d) => { for (const p of d?.photos || []) out.push({ url: `${p.src.original}?auto=compress&cs=tinysrgb&w=1620`, credit: `${p.photographer} / Pexels` }); }).catch(() => null);
  if (pb && out.length < 3) await fetch(`https://pixabay.com/api/?key=${pb}&q=${encodeURIComponent(q)}&image_type=photo&orientation=vertical&min_height=1600&per_page=6&safesearch=true`, { signal: AbortSignal.timeout(12000) })
    .then((r) => (r.ok ? r.json() : null)).then((d) => { for (const h of d?.hits || []) out.push({ url: h.largeImageURL, credit: `${h.user} / Pixabay` }); }).catch(() => null);
  return out;
}

async function looksRight(buf: Buffer, title: string, line: string): Promise<{ x: number; y: number } | null> {
  const sharp = (await import("sharp")).default;
  const small = await sharp(buf).resize(640, 640, { fit: "inside" }).jpeg({ quality: 70 }).toBuffer();
  const { data: v } = await visionJson<{ shows?: string; fits?: boolean; real?: boolean; face?: boolean; text?: boolean; misleading?: boolean; x?: number; y?: number }>(
    `A local news video uses stock photos marked "Stock photo". News: "${title}". The photo is shown while the narrator says: "${line}".
Answer as JSON: {"shows":"what the photo shows, in a few words","fits":true if a viewer would find it a natural illustration of this line,"real":false if it is a drawing, 3D render, toy or obviously AI made,"face":true if one person's face is clearly recognizable and large,"text":true if a readable brand, sign, license plate or foreign text is prominent,"misleading":true if it could be taken for the real people or the real event, shows a clearly different place or season, or is shocking or in bad taste,"x":the center of the main subject from the left edge, 0 to 100,"y":the same from the top edge, 0 to 100}`,
    `data:image/jpeg;base64,${small.toString("base64")}`, 300);
  const at = (n?: number) => (Number.isFinite(Number(n)) ? Math.min(1, Math.max(0, Number(n) / 100)) : 0.5);
  return v.fits === true && v.real !== false && !v.face && !v.text && !v.misleading ? { x: at(v.x ?? 50), y: at(v.y ?? 50) } : null;
}

/** One photo per line where possible; at least four different ones, or it fails. */
export async function photosFor(title: string, lines: { say: string; photo: string; photo2?: string }[]): Promise<(ReelPhoto | null)[]> {
  const used = new Set<string>(), out: (ReelPhoto | null)[] = lines.map(() => null);
  const one = async (i: number) => {
    for (const q of [lines[i].photo, lines[i].photo2]) if (q && !out[i]) await look(i, q);
  };
  const look = async (i: number, q: string) => {
    let tried = 0;
    for (const h of await search(q)) {
      if (used.has(h.url) || tried >= 3) continue;
      used.add(h.url); tried++;
      try {
        const r = await fetch(h.url, { signal: AbortSignal.timeout(20000) });
        if (!r.ok) continue;
        const buf = Buffer.from(await r.arrayBuffer());
        const at = await looksRight(buf, title, lines[i].say);
        if (at) { out[i] = { ...h, buf, ...at }; return; }
      } catch { /* next one */ }
    }
  };
  for (let i = 0; i < lines.length; i += 3) await Promise.all([i, i + 1, i + 2].filter((x) => x < lines.length).map(one));
  const good = out.filter(Boolean).length;
  if (good < 4 || !out.slice(0, 2).some(Boolean)) throw new Error(`only ${good} good photos`);
  return out;
}
