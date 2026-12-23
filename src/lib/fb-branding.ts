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

export async function applyBranding(pageId: string, token: string, slug: string, only?: string | null) {
  const { logo, cover } = await buildBranding(slug);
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
 * first, at most one attempt per 20 hours. The result is kept on the row, so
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
  const r = await applyBranding(p.page_id, p.access_token, p.site_slug).catch((e) => ({ ok: false, error: String(e) }));
  await query(`UPDATE facebook_pages SET branded_at = NOW(), branding_ok = $2, branding_result = $3 WHERE page_id = $1`,
    [p.page_id, r.ok, JSON.stringify(r).slice(0, 2000)]);
  return p.site_slug;
}
