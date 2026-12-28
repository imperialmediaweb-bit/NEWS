import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import pool from "@/lib/db";
import { sites } from "@/config/sites";
import { mockupOf } from "@/config/design-cfg";

/** 1200x630 picture of a live coupon: for Facebook posts and link previews. */
const FONT = (f: string) => fetch(`https://cdn.jsdelivr.net/npm/@fontsource/${f}`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
let fonts: Promise<[ArrayBuffer | null, ArrayBuffer | null, ArrayBuffer | null]> | null = null;
const loadFonts = () => (fonts ??= Promise.all([
  FONT("playfair-display@5.0.0/files/playfair-display-latin-900-normal.woff"),
  FONT("inter@5.0.0/files/inter-latin-600-normal.woff"),
  FONT("inter@5.0.0/files/inter-latin-800-normal.woff"),
]));

export async function GET(req: NextRequest) {
  const id = Number(req.nextUrl.searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return new Response("Not found", { status: 404 });
  const { rows } = await pool.query(`SELECT d.title, d.code, d.expires_at, d.site_slug, b.name, b.city, b.phone, b.logo_url FROM business_deals d JOIN businesses b ON b.id = d.business_id WHERE d.id = $1 AND d.status = 'live'`, [id]).catch(() => ({ rows: [] }));
  const d = rows[0] as { title: string; code: string | null; expires_at: Date; site_slug: string; name: string; city: string; phone: string | null; logo_url: string | null } | undefined;
  const site = d && sites[d.site_slug];
  if (!d || !site) return new Response("Not found", { status: 404 });
  const m = mockupOf(d.site_slug);
  const ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  const [display, sans, sansBold] = await loadFonts();
  const fontList = [
    display && { name: "Display", data: display, weight: 900 as const, style: "normal" as const },
    sans && { name: "Sans", data: sans, weight: 600 as const, style: "normal" as const },
    sansBold && { name: "Sans", data: sansBold, weight: 800 as const, style: "normal" as const },
  ].filter(Boolean) as { name: string; data: ArrayBuffer; weight: 600 | 800 | 900; style: "normal" }[];
  const ini = d.name.replace(/[^A-Za-z0-9 ]/g, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "★";
  const until = new Date(d.expires_at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: `linear-gradient(135deg, ${ink}, ${acc})`, padding: 36, fontFamily: "Sans" }}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", background: "#fff", borderRadius: 32, border: `6px dashed ${acc}`, padding: "36px 48px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 22, fontWeight: 800, letterSpacing: 3, color: ink, textTransform: "uppercase" }}>
            <span>{site.name} · Business Directory</span>
            <span style={{ background: acc, color: "#fff", borderRadius: 999, padding: "6px 18px", fontSize: 20 }}>Coupon</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", marginTop: 30 }}>
            {d.logo_url
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={d.logo_url} width={120} height={120} style={{ borderRadius: 24, objectFit: "contain", background: "#fff", border: "2px solid #eee" }} alt="" />
              : <div style={{ width: 120, height: 120, borderRadius: 24, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontFamily: "Display", fontSize: 52, background: `linear-gradient(145deg, ${acc}, ${ink})` }}>{ini}</div>}
            <div style={{ display: "flex", flexDirection: "column", marginLeft: 28, flex: 1 }}>
              <div style={{ fontFamily: "Display", fontSize: d.name.length > 28 ? 50 : 62, lineHeight: 1.05, color: "#111" }}>{d.name}</div>
              <div style={{ fontSize: 26, color: "#555", marginTop: 6 }}>{`${d.city}${d.phone ? ` · ${d.phone}` : ""}`}</div>
            </div>
          </div>
          <div style={{ display: "flex", marginTop: 28, background: `${acc}14`, borderRadius: 24, padding: "22px 28px", fontSize: d.title.length > 40 ? 40 : 50, fontWeight: 800, color: acc, lineHeight: 1.1 }}>{d.title}</div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "auto" }}>
            {d.code ? <div style={{ display: "flex", background: acc, color: "#fff", borderRadius: 18, padding: "10px 26px", fontSize: 44, fontWeight: 800, letterSpacing: 6 }}>{d.code}</div> : <div style={{ display: "flex" }} />}
            <div style={{ display: "flex", background: ink, color: "#fff", borderRadius: 999, padding: "10px 24px", fontSize: 26, fontWeight: 800 }}>Valid until {until}</div>
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, fonts: fontList.length ? fontList : undefined, headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } },
  );
}
