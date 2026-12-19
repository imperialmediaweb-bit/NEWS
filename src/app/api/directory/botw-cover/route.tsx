import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import pool from "@/lib/db";
import { sites } from "@/config/sites";
import { mockupOf } from "@/config/design-cfg";
import { catBySlug } from "@/lib/directory-categories";

/**
 * The cover (1200x630) of a Business of the Week story, in the paper's colours, with the
 * business's name. Used instead of the owner's own photo, which is often a small portrait
 * that looks blurred when stretched across the top of an article.
 */
export async function GET(req: NextRequest) {
  const slug = (req.nextUrl.searchParams.get("b") || "").slice(0, 200);
  const { rows } = await pool.query(
    `SELECT b.name, b.city, b.category, b.site_slug, w.created_at FROM businesses b
       LEFT JOIN business_of_week w ON w.business_id = b.id
      WHERE b.slug = $1 ORDER BY w.created_at DESC NULLS LAST LIMIT 1`, [slug]).catch(() => ({ rows: [] }));
  const b = rows[0] as { name: string; city: string; category: string; site_slug: string; created_at: Date | null } | undefined;
  if (!b) return new Response("Not found", { status: 404 });
  const site = sites[b.site_slug];
  const m = mockupOf(b.site_slug);
  const ink = m?.ink || "#14213d", acc = m?.acc || site?.accent || "#c8102e";
  const cat = catBySlug(b.category);
  const when = (b.created_at ? new Date(b.created_at) : new Date()).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
  const size = b.name.length > 48 ? 58 : b.name.length > 30 ? 72 : 88;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: ink, color: "#fff", fontFamily: "serif" }}>
        <div style={{ display: "flex", width: 28, height: "100%", background: acc }} />
        <div style={{ display: "flex", flex: 1, flexDirection: "column", justifyContent: "space-between", padding: "64px 72px" }}>
          <div style={{ display: "flex", alignItems: "center", fontSize: 26, letterSpacing: 6, fontWeight: 700, color: "#fff", opacity: 0.85 }}>
            <div style={{ display: "flex", width: 56, height: 4, background: acc, marginRight: 20 }} />
            {`${site?.name || "Express"} · Business Guide`.toUpperCase()}
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", alignSelf: "flex-start", background: acc, color: "#fff", fontSize: 30, fontWeight: 800, letterSpacing: 3, padding: "10px 22px", marginBottom: 28 }}>★ BUSINESS OF THE WEEK</div>
            <div style={{ display: "flex", fontSize: size, fontWeight: 800, lineHeight: 1.05, letterSpacing: -1 }}>{b.name}</div>
            <div style={{ display: "flex", fontSize: 34, marginTop: 22, opacity: 0.9 }}>{`${cat?.name || "Local business"} · ${b.city}${site ? `, ${site.stateAbbr}` : ""}`}</div>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, opacity: 0.8 }}>
            <div style={{ display: "flex" }}>{when}</div>
            <div style={{ display: "flex" }}>Chosen by Express Score · nobody can pay for it</div>
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800" } }
  );
}
