import { visionJson } from "@/lib/llm-vision";

/** Free stock photos (Pexels, Pixabay), upright, each looked at before use. */
/** x, y: where the subject is, 0 to 1, so the crop keeps it */
export type ReelPhoto = { url: string; credit: string; buf: Buffer; x?: number; y?: number };
type Hit = { url: string; credit: string };

async function search(q: string, upright = true): Promise<Hit[]> {
  const out: Hit[] = [], px = process.env.PEXELS_API_KEY, pb = process.env.PIXABAY_API_KEY;
  if (px) await fetch(`https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}&locale=en-US&per_page=15${upright ? "&orientation=portrait" : "&orientation=landscape"}`, { headers: { Authorization: px }, signal: AbortSignal.timeout(12000) })
    .then((r) => (r.ok ? r.json() : null)).then((d) => { for (const p of d?.photos || []) out.push({ url: `${p.src.original}?auto=compress&cs=tinysrgb&${upright ? "w=1620" : "h=2200"}`, credit: `${p.photographer} / Pexels` }); }).catch(() => null);
  if (pb && upright && out.length < 5) await fetch(`https://pixabay.com/api/?key=${pb}&q=${encodeURIComponent(q)}&image_type=photo&orientation=vertical&min_height=1600&per_page=8&safesearch=true`, { signal: AbortSignal.timeout(12000) })
    .then((r) => (r.ok ? r.json() : null)).then((d) => { for (const h of d?.hits || []) out.push({ url: h.largeImageURL, credit: `${h.user} / Pixabay` }); }).catch(() => null);
  return out;
}

type Look = { shows?: string; score?: number; american?: boolean; real?: boolean; people?: boolean; child?: boolean; face?: boolean; text?: boolean; bad?: boolean; x?: number; y?: number };

/** Where the subject is when the photo may be used, otherwise the reason against it. */
async function look(buf: Buffer, title: string, state: string, line: string, named: boolean): Promise<{ no: string } | { x: number; y: number; score: number }> {
  const sharp = (await import("sharp")).default;
  const small = await sharp(buf).resize(768, 768, { fit: "inside" }).jpeg({ quality: 72 }).toBuffer();
  // captions sit on a dark shade already, so a dark photo leaves nothing to see
  const light = (await sharp(small).greyscale().stats()).channels[0].mean;
  if (light < 60) return { no: "too dark" };
  const { data: v } = await visionJson<Look>(
    `You are the picture editor of a local newspaper in ${state}, USA. A short video about this news uses stock photos: "${title}". This photo would be shown while the narrator says: "${line}".
Answer as JSON:
"shows": what the photo shows, in a few words
"score": how good it is as an illustration, 0 to 10. 9 or 10: shows the very subject of the news. 6 to 8: a natural background picture for the news, even if it does not show the exact words of the sentence (houses for a story on home prices, an airport or a friendly dog for a story on dogs at an airport). 3 to 5: only loosely related, or the wrong condition or mood (a stray or caged dog for a cheerful pet story, a ruined house for home prices, summer for a snow story). 0 to 2: unrelated
"american": false if it clearly looks like another country (buildings, signs, vehicles, plates, uniforms, streets)
"real": false if it is a drawing, 3D render, toy or obviously AI made
"people": true if any person is visible, also from behind
"child": true if a child or teenager is visible
"face": true if one person's face is large and recognizable
"text": true if a brand, sign, plate or foreign text is easy to read
"bad": true if it is shocking, sad or in bad taste for this news
"x", "y": where the face or head of the main subject is (or its center, if it has none), from the left edge and from the top edge, 0 to 100`,
    `data:image/jpeg;base64,${small.toString("base64")}`, 400);
  const no = !(Number(v.score) >= 6) ? `score ${Number(v.score) || 0}` : v.american === false ? "foreign" : v.real === false ? "not real" : v.child ? "child" : named && v.people ? "person on a named line" : v.face ? "face" : v.text ? "text" : v.bad ? "bad taste" : "";
  const at = (n?: number) => (Number.isFinite(Number(n)) ? Math.min(1, Math.max(0, Number(n) / 100)) : 0.5);
  return no ? { no } : { x: at(v.x ?? 50), y: at(v.y ?? 50), score: Number(v.score) };
}

/** One photo per line where possible; at least `least` different ones, or it fails and says why. */
export async function photosFor(title: string, state: string, lines: { say: string; photo: string; photo2?: string }[], least = 4): Promise<(ReelPhoto | null)[]> {
  const used = new Set<string>(), out: (ReelPhoto | null)[] = lines.map(() => null), why: Record<string, number> = {};
  const count = (k: string) => { why[k] = (why[k] || 0) + 1; };
  const tryOne = async (i: number, q: string, upright: boolean, most: number) => {
    // two names in a row, or a quote, means the sentence is about a real person
    const named = /[“"]|\b(?:said|says|told|called)\b|(?<=[a-z,] )[A-Z][a-z]+ [A-Z][a-z]+ (?:said|says|told|called)/.test(lines[i].say);
    let tried = 0, best: (ReelPhoto & { score: number }) | null = null;
    for (const h of await search(q, upright)) {
      if (tried >= most || (best && best.score >= 9)) break;
      if (used.has(h.url)) continue;
      used.add(h.url); tried++;
      try {
        const r = await fetch(h.url, { signal: AbortSignal.timeout(20000) });
        if (!r.ok) { count("download"); continue; }
        const buf = Buffer.from(await r.arrayBuffer()), v = await look(buf, title, state, lines[i].say, named);
        if ("no" in v) count(v.no); else if (!best || v.score > best.score) best = { ...h, buf, ...v };
      } catch (e) { count(String(e).slice(0, 60)); }
    }
    if (best) out[i] = best;
  };
  const each = async (f: (i: number) => Promise<void>) => { for (let i = 0; i < lines.length; i += 2) await Promise.all([i, i + 1].filter((x) => x < lines.length && !out[x]).map(f)); };
  const good = () => out.filter(Boolean).length;
  await each((i) => tryOne(i, lines[i].photo, true, 4));
  await each((i) => tryOne(i, lines[i].photo2 || lines[i].photo, true, 3));
  if (good() < 5) await each((i) => tryOne(i, lines[i].photo, false, 3));
  if (good() < least) throw new Error(`only ${good()} good photos; turned down: ${JSON.stringify(why).slice(0, 300)}`);
  // the opening needs its own picture
  if (!out[0]) { const k = out.findIndex(Boolean); out[0] = out[k]; out[k] = null; }
  return out;
}
