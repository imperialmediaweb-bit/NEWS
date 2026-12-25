import { readFile } from "fs/promises";
import path from "path";
import sharp from "sharp";
import { query } from "./db";
import { FB_GRAPH } from "./facebook";

/**
 * A newspaper's Facebook Page logo (profile picture) and cover, built from
 * the paper's own brand images, and the call that puts them on the Page.
 * Needs pages_manage_metadata on the Page token.
 */
export async function buildBranding(slug: string): Promise<{ logo: Buffer; cover: Buffer }> {
  const dir = path.join(process.cwd(), "public", "brand");
  const square = await readFile(path.join(dir, `${slug}-square.png`));
  const wide = await readFile(path.join(dir, `${slug}-wide.png`));
  const sq = await sharp(square).flatten({ background: "#ffffff" }).trim({ threshold: 20 }).resize({ width: 760 }).toBuffer();
  const sqH = (await sharp(sq).metadata()).height || 212;
  const logo = await sharp({ create: { width: 1000, height: 1000, channels: 3, background: "#ffffff" } })
    .composite([{ input: sq, top: Math.round((1000 - sqH) / 2), left: 120 }]).jpeg({ quality: 92 }).toBuffer();
  const W = 1640, H = 624;
  const mark = await sharp(wide).flatten({ background: "#ffffff" }).trim({ threshold: 20 }).resize({ width: 1100 }).toBuffer();
  const markH = (await sharp(mark).metadata()).height || 308;
  const cover = await sharp({ create: { width: W, height: H, channels: 3, background: "#ffffff" } })
    .composite([{ input: mark, top: Math.round((H - markH) / 2), left: Math.round((W - 1100) / 2) }])
    .jpeg({ quality: 90 }).toBuffer();
  return { logo, cover };
}

async function fbForm(url: string, form: FormData) {
  const r = await fetch(url, { method: "POST", body: form, signal: AbortSignal.timeout(60000) });
  return r.json().catch(() => ({ error: { message: `HTTP ${r.status}` } }));
}

export async function applyBranding(pageId: string, token: string, slug: string, only?: string | null, coverOverride?: Buffer) {
  const built = await buildBranding(slug);
  const logo = built.logo, cover = coverOverride || built.cover;
  const out: { logo?: unknown; cover?: unknown; ok: boolean } = { ok: true };
  if (only !== "cover") {
    const f = new FormData();
    f.append("access_token", token);
    f.append("source", new Blob([new Uint8Array(logo)], { type: "image/jpeg" }), "logo.jpg");
    out.logo = await fbForm(`${FB_GRAPH}/${pageId}/picture`, f);
    if ((out.logo as { error?: unknown })?.error) out.ok = false;
  }
  if (only !== "logo") {
    const f = new FormData();
    f.append("access_token", token);
    f.append("published", "false");
    f.append("source", new Blob([new Uint8Array(cover)], { type: "image/jpeg" }), "cover.jpg");
    const photo = await fbForm(`${FB_GRAPH}/${pageId}/photos`, f);
    if (photo?.id) {
      const c = new FormData();
      c.append("access_token", token);
      c.append("cover", photo.id);
      out.cover = await fbForm(`${FB_GRAPH}/${pageId}`, c);
    } else out.cover = photo;
    if ((out.cover as { error?: unknown })?.error) out.ok = false;
  }
  return out;
}

/**
 * One Page a day gets its logo and cover: the most recently linked Page
 * first, at most one attempt per 20 hours. The cover is an AI newsroom scene of
 * the paper's own state (see COVER_SCENES), so no two are alike. The result is kept on the row, so
 * a refusal is visible and is not retried every five minutes.
 */
export async function brandNextPage(): Promise<string | null> {
  await query(`ALTER TABLE facebook_pages ADD COLUMN IF NOT EXISTS linked_at TIMESTAMPTZ`);
  await query(`ALTER TABLE facebook_pages ADD COLUMN IF NOT EXISTS branded_at TIMESTAMPTZ`);
  await query(`ALTER TABLE facebook_pages ADD COLUMN IF NOT EXISTS branding_ok BOOLEAN`);
  await query(`ALTER TABLE facebook_pages ADD COLUMN IF NOT EXISTS branding_result TEXT`);
  const { rows: recent } = await query(`SELECT 1 FROM facebook_pages WHERE branded_at > NOW() - INTERVAL '20 hours' LIMIT 1`);
  if (recent.length) return null;
  const { rows } = await query(
    `SELECT page_id, access_token, site_slug FROM facebook_pages
      WHERE site_slug IS NOT NULL AND site_slug <> '' AND site_slug <> 'south-dakota-express'
        AND branding_ok IS NOT TRUE
      ORDER BY linked_at DESC NULLS LAST, branded_at ASC NULLS FIRST, page_name LIMIT 1`);
  const p = rows[0];
  if (!p) return null;
  // mark the attempt first, so a slow image never starts a second one
  await query(`UPDATE facebook_pages SET branded_at = NOW() WHERE page_id = $1`, [p.page_id]);
  const { sites } = await import("@/config/sites");
  const name = ((sites as Record<string, { name: string }>)[p.site_slug]?.name || "").replace(/ Express$/, "");
  const r = await makeAiCover(p.site_slug, name)
    .then((cover) => applyBranding(p.page_id, p.access_token, p.site_slug, null, cover))
    .catch((e) => ({ ok: false, error: String(e) }));
  await query(`UPDATE facebook_pages SET branded_at = NOW(), branding_ok = $2, branding_result = $3 WHERE page_id = $1`,
    [p.page_id, r.ok, JSON.stringify(r).slice(0, 2000)]);
  return p.site_slug;
}

/**
 * Each paper's Facebook cover is its own newsroom scene, set in its state,
 * so no two covers look alike. The logo goes on top, on the left.
 */
const COVER_SCENES: Record<string, string> = {
  "florida-express": "a TV news reporter with a microphone and a camera operator filming on a sunny Miami beach boardwalk with palm trees, folded newspapers on a bench",
  "texas-express": "a news crew with a shoulder camera interviewing a rancher at a dusty Texas rodeo arena at golden hour, a stack of newspapers on a hay bale",
  "new-york-express": "a busy newsroom by a large window overlooking Manhattan skyscrapers and yellow taxis, journalists at desks, a printing press stack of fresh newspapers",
  "washington-express": "a photojournalist with a long-lens camera by the Seattle waterfront on a misty morning, the Space Needle in the background, a reporter taking notes",
  "arizona-express": "a reporter and a camera operator on a red-rock desert road at sunset with saguaro cacti, a press van with an antenna",
  "colorado-express": "a news photographer on a snowy mountain overlook above Denver, a reporter in a winter jacket holding a microphone",
  "oregon-express": "journalists in rain jackets reporting from a misty Oregon coast with sea stacks, a camera on a tripod, newspapers in a waterproof bag",
  "oklahoma-express": "a local news team interviewing farmers in a wide wheat field under a big prairie sky, a vintage pickup truck with newspapers",
  "utah-express": "a photographer capturing red sandstone arches at sunrise while a reporter writes in a notebook, a laptop on a camp table",
  "wisconsin-express": "a small-town newsroom with editors reviewing printed pages, a lakeside window with fall trees, cheese-market banners outside",
  "new-mexico-express": "a reporter recording a podcast with a studio microphone in an adobe-walled room, hot air balloons visible through the window",
  "hawaii-express": "a news videographer filming surfers on a Hawaiian beach, a reporter with a microphone, lush green mountains behind",
  "west-virginia-express": "journalists on a mountain bridge over a river gorge in autumn colors, a camera operator and a reporter with a notepad",
  "rhode-island-express": "a newspaper editor reading fresh front pages on a harbor dock with sailboats in Newport, a photographer nearby",
  "michigan-express": "a news crew on the Great Lakes shoreline with a lighthouse, a reporter interviewing a fisherman, a camera on a tripod",
  "nevada-express": "a night news shoot under neon city lights, a camera operator and a reporter, desert mountains at dusk in the distance",
  "new-hampshire-express": "reporters with microphones at a granite mountain overlook in the White Mountains of New Hampshire in autumn colors",
  "vermont-express": "a reporter with a notebook and a photographer at a red covered bridge in a Vermont village with autumn maples and a white church steeple",
  "wyoming-express": "a photojournalist on horseback-country plains with mountain peaks and bison in the distance, a reporter with a satellite phone",
  "connecticut-express": "a news crew filming at the historic Mystic Seaport with tall ships and a New England harbor village, a reporter holding a microphone",
  "kentucky-express": "reporters at a horse farm with white fences and green rolling hills, a camera filming a thoroughbred at dawn",
  "louisiana-express": "a jazz street scene at night with a reporter interviewing a musician, a camera light, wrought-iron balconies",
  "minnesota-express": "a reporter on a frozen lake with ice-fishing huts, a camera operator in a parka, a winter sunrise",
  "missouri-express": "a press photographer on a riverfront with a big steel arch in the background, a reporter with a notebook",
  "montana-express": "a news van parked on a remote mountain highway, a camera crew filming wide valleys and big sky",
  "nebraska-express": "a radio reporter with a field recorder in golden cornfields beside a grain elevator at sunset",
  "north-carolina-express": "a reporter and a photographer on a lighthouse beach of the Outer Banks, newspapers in a beach bag",
  "virginia-express": "a reporter and a camera operator on a Blue Ridge Parkway overlook in Virginia with layered blue mountains at sunrise",
  "maryland-express": "a news crew at a harbor with crab boats and row houses, a reporter holding a microphone",
  "mississippi-express": "a reporter interviewing a blues guitarist on a porch, a riverboat on a wide river in the background",
  "south-carolina-express": "a photographer under live oaks with Spanish moss, a reporter writing notes, pastel historic houses",
  "new-jersey-express": "a boardwalk news shoot at the shore, a camera crew and a reporter, an amusement pier behind",
};

export async function makeAiCover(slug: string, stateName: string): Promise<Buffer> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("OPENAI_API_KEY not set");
  const scene = COVER_SCENES[slug] || `local journalists with a camera and a microphone reporting outdoors at a recognizable landmark of ${stateName}`;
  const prompt = `Photorealistic wide editorial photograph for the ${stateName} local news brand cover: ${scene}. The setting must be clearly and recognizably ${stateName}. Natural light, documentary style, real people, no text, no letters, no logos, no watermarks. Leave calmer, less busy space on the left third.`;
  const res = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: process.env.KIT_IMAGE_MODEL || "gpt-image-2.5-flare", prompt, size: "1536x1024", quality: "medium", n: 1 }),
  });
  const j = (await res.json().catch(() => ({}))) as { data?: Array<{ b64_json?: string }>; error?: { message?: string } };
  const b64 = j.data?.[0]?.b64_json;
  if (!res.ok || !b64) throw new Error(j.error?.message || `OpenAI ${res.status}`);
  const W = 1640, H = 624;
  const photo = await sharp(Buffer.from(b64, "base64")).resize({ width: W, height: H, fit: "cover", position: "centre" }).toBuffer();
  const wide = await readFile(path.join(process.cwd(), "public", "brand", `${slug}-wide.png`));
  const mark = await sharp(wide).flatten({ background: "#ffffff" }).trim({ threshold: 20 }).resize({ width: 560 }).toBuffer();
  const mh = (await sharp(mark).metadata()).height || 160;
  const pad = 34, bw = 560 + pad * 2, bh = mh + pad * 2;
  const panel = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${bw}" height="${bh}"><rect width="${bw}" height="${bh}" rx="18" fill="#ffffff" fill-opacity="0.94"/></svg>`);
  const top = Math.round((H - bh) / 2);
  return sharp(photo).composite([
    { input: panel, top, left: 90 },
    { input: mark, top: top + pad, left: 90 + pad },
  ]).jpeg({ quality: 88 }).toBuffer();
}
