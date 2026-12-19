import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import pool from "@/lib/db";
import { sites } from "@/config/sites";
import { mockupOf } from "@/config/design-cfg";
import { catBySlug } from "@/lib/directory-categories";

/**
 * The cover (1200x630) of a Business of the Week story: the background painted for it (the trade and
 * town in the paper's colours, see paintCovers) with the business's name over it in the paper's display
 * font. Until the painting is ready, the same card on the paper's ink colour.
 */
const FONT = (f: string) => fetch(`https://cdn.jsdelivr.net/npm/@fontsource/${f}`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
let fonts: Promise<[ArrayBuffer | null, ArrayBuffer | null, ArrayBuffer | null]> | null = null;
const loadFonts = () => (fonts ??= Promise.all([
  FONT("playfair-display@5.0.0/files/playfair-display-latin-900-normal.woff"),
  FONT("inter@5.0.0/files/inter-latin-600-normal.woff"),
  FONT("inter@5.0.0/files/inter-latin-800-normal.woff"),
]));

export async function GET(req: NextRequest) {
  const slug = (req.nextUrl.searchParams.get("b") || "").slice(0, 200);
  const { rows } = await pool.query(
    `SELECT b.name, b.city, b.category, b.site_slug, w.created_at, w.cover_art FROM businesses b
       LEFT JOIN business_of_week w ON w.business_id = b.id
      WHERE b.slug = $1 ORDER BY w.created_at DESC NULLS LAST LIMIT 1`, [slug]).catch(() => ({ rows: [] }));
  const b = rows[0] as { name: string; city: string; category: string; site_slug: string; created_at: Date | null; cover_art: string | null } | undefined;
  if (!b) return new Response("Not found", { status: 404 });
  const site = sites[b.site_slug];
  const m = mockupOf(b.site_slug);
  const ink = m?.ink || "#14213d", acc = m?.acc || site?.accent || "#c8102e";
  const cat = catBySlug(b.category);
  const when = (b.created_at ? new Date(b.created_at) : new Date()).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
  const size = b.name.length > 44 ? 60 : b.name.length > 28 ? 74 : 92;
  const [display, sans, sansBold] = await loadFonts();
  const fontList = [
    display && { name: "Display", data: display, weight: 900 as const, style: "normal" as const },
    sans && { name: "Sans", data: sans, weight: 600 as const, style: "normal" as const },
    sansBold && { name: "Sans", data: sansBold, weight: 800 as const, style: "normal" as const },
  ].filter(Boolean) as { name: string; data: ArrayBuffer; weight: 600 | 800 | 900; style: "normal" }[];
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: ink, color: "#fff", fontFamily: "Sans" }}>
        {b.cover_art && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={b.cover_art} alt="" width={1200} height={630} style={{ position: "absolute", top: 0, left: 0, width: 1200, height: 630, objectFit: "cover" }} />
        )}
        <div style={{ position: "absolute", top: 0, left: 0, width: 1200, height: 630, display: "flex", background: `linear-gradient(90deg, ${ink} 0%, ${ink}f2 38%, ${ink}99 62%, ${ink}00 100%)` }} />
        <div style={{ position: "absolute", top: 0, left: 0, width: 14, height: 630, display: "flex", background: acc }} />
        <div style={{ position: "relative", display: "flex", flexDirection: "column", justifyContent: "space-between", width: 900, height: 630, padding: "58px 64px 54px 78px" }}>
          <div style={{ display: "flex", alignItems: "center", fontSize: 22, letterSpacing: 5, fontWeight: 800, opacity: 0.9 }}>
            {`${site?.name || "Express"} · Business Guide`.toUpperCase()}
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", alignSelf: "flex-start", background: acc, color: "#fff", fontSize: 24, fontWeight: 800, letterSpacing: 4, padding: "10px 20px", borderRadius: 6, marginBottom: 26 }}>BUSINESS OF THE WEEK</div>
            <div style={{ display: "flex", fontFamily: "Display", fontSize: size, fontWeight: 900, lineHeight: 1.02, letterSpacing: -1 }}>{b.name}</div>
            <div style={{ display: "flex", width: 90, height: 4, background: acc, marginTop: 28, marginBottom: 22 }} />
            <div style={{ display: "flex", fontSize: 30, fontWeight: 600, opacity: 0.95 }}>{`${cat?.name || "Local business"} · ${b.city}${site ? `, ${site.stateAbbr}` : ""}`}</div>
          </div>
          <div style={{ display: "flex", fontSize: 21, fontWeight: 600, opacity: 0.8 }}>{`${when} · Chosen by Express Score. Nobody can pay for it.`}</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, fonts: fontList.length ? fontList : undefined,
      headers: { "Cache-Control": b.cover_art ? "public, max-age=86400, s-maxage=604800" : "public, max-age=300, s-maxage=600" } }
  );
}
