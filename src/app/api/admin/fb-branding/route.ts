import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { buildBranding, applyBranding, makeAiCover } from "@/lib/fb-branding";
import { sites } from "@/config/sites";

/**
 * Sets a newspaper's Facebook Page profile picture (its square logo) and
 * cover (its wide logo, trimmed, on a white 1640x624 banner).
 * Needs the pages_manage_metadata permission on the Page token.
 *   GET /api/admin/fb-branding?key=…&site=florida-express[&dry=1][&only=logo|cover]
 * The Page is found by site_slug, or by name ("Florida Express") when the
 * Page is connected but not yet linked to its site.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 120;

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

  // ?ai=1: one AI newsroom cover for this paper, returned as the image (costs one OpenAI image)
  if (sp.get("ai") === "1") {
    const img = await makeAiCover(slug, site.name.replace(/ Express$/, ""));
    return new NextResponse(new Uint8Array(img), { headers: { "Content-Type": "image/jpeg" } });
  }
  if (dry) {
    const { logo, cover } = await buildBranding(slug);
    const which = sp.get("img");
    if (which === "logo" || which === "cover") {
      return new NextResponse(new Uint8Array(which === "logo" ? logo : cover), { headers: { "Content-Type": "image/jpeg" } });
    }
    return NextResponse.json({ page: page.page_name, dry: true, logoBytes: logo.length, coverBytes: cover.length });
  }
  const out = { page: page.page_name, ...(await applyBranding(page.page_id, page.access_token, slug, only)) };
  return NextResponse.json(out);
}
