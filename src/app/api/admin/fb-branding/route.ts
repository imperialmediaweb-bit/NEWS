import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import sharp from "sharp";
import pool from "@/lib/db";
import { FB_GRAPH } from "@/lib/facebook";
import { sites } from "@/config/sites";

/**
 * Sets a newspaper's Facebook Page profile picture (its square logo) and
 * cover (its wide logo on a white 1640x624 banner, with the site address).
 * Needs the pages_manage_metadata permission on the Page token.
 *   GET /api/admin/fb-branding?key=…&site=florida-express[&dry=1][&only=logo|cover]
 * The Page is found by site_slug, or by name ("Florida Express") when the
 * Page is connected but not yet linked to its site.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 120;

async function fbForm(url: string, form: FormData) {
  const r = await fetch(url, { method: "POST", body: form, signal: AbortSignal.timeout(60000) });
  return r.json().catch(() => ({ error: { message: `HTTP ${r.status}` } }));
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const key = sp.get("key") || req.headers.get("authorization")?.replace("Bearer ", "");
  if (!process.env.CRON_SECRET || key !== process.env.CRON_SECRET) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const slug = sp.get("site") || "";
  const site = (sites as Record<string, { name: string; domain: string }>)[slug];
  if (!site) return NextResponse.json({ error: "unknown site" }, { status: 400 });
  const only = sp.get("only");
  const dry = sp.get("dry") === "1";

  const { rows } = await pool.query(
    `SELECT page_id, page_name, access_token FROM facebook_pages
      WHERE site_slug = $1 OR (site_slug IS NULL AND lower(page_name) = lower($2)) LIMIT 1`,
    [slug, site.name]);
  const page = rows[0];
  if (!page) return NextResponse.json({ error: "no connected Facebook page for this site" }, { status: 404 });

  const dir = path.join(process.cwd(), "public", "brand");
  const square = await readFile(path.join(dir, `${slug}-square.png`));
  const wide = await readFile(path.join(dir, `${slug}-wide.png`));

  const logo = await sharp(square).flatten({ background: "#ffffff" }).jpeg({ quality: 92 }).toBuffer();
  const W = 1640, H = 624;
  const mark = await sharp(wide).resize({ width: 1240 }).png().toBuffer();
  const markH = (await sharp(mark).metadata()).height || 310;
  const domain = site.domain.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const text = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="60"><text x="50%" y="42" text-anchor="middle" font-family="Georgia, serif" font-size="34" fill="#555">${domain}</text></svg>`);
  const top = Math.round((H - markH - 60) / 2);
  const cover = await sharp({ create: { width: W, height: H, channels: 3, background: "#ffffff" } })
    .composite([{ input: mark, top, left: Math.round((W - 1240) / 2) }, { input: text, top: top + markH - 10, left: 0 }])
    .jpeg({ quality: 90 }).toBuffer();

  if (dry) {
    const which = sp.get("img");
    if (which === "logo" || which === "cover") {
      return new NextResponse(new Uint8Array(which === "logo" ? logo : cover), { headers: { "Content-Type": "image/jpeg" } });
    }
    return NextResponse.json({ page: page.page_name, dry: true, logoBytes: logo.length, coverBytes: cover.length });
  }

  const token = page.access_token as string;
  const out: Record<string, unknown> = { page: page.page_name };

  if (only !== "cover") {
    const f = new FormData();
    f.append("access_token", token);
    f.append("source", new Blob([new Uint8Array(logo)], { type: "image/jpeg" }), "logo.jpg");
    out.logo = await fbForm(`${FB_GRAPH}/${page.page_id}/picture`, f);
  }

  if (only !== "logo") {
    const f = new FormData();
    f.append("access_token", token);
    f.append("published", "false");
    f.append("source", new Blob([new Uint8Array(cover)], { type: "image/jpeg" }), "cover.jpg");
    const photo = await fbForm(`${FB_GRAPH}/${page.page_id}/photos`, f);
    if (photo?.id) {
      const c = new FormData();
      c.append("access_token", token);
      c.append("cover", photo.id);
      out.cover = await fbForm(`${FB_GRAPH}/${page.page_id}`, c);
    } else out.cover = photo;
  }

  return NextResponse.json(out);
}
