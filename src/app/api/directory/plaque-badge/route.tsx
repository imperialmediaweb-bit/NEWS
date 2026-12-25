import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import { getSiteByDomain } from "@/config/sites";
import { getBusiness } from "@/lib/directory";
import { plaqueTier, plaquePaid, TIER_LABEL } from "@/lib/plaque";
import { RC_YEAR } from "@/lib/readers-choice";

/** 600x600 gold Readers' Choice seal for a business's website. Watermarked until the badge or plaque is bought. */
const FONT = (f: string) => fetch(`https://cdn.jsdelivr.net/npm/@fontsource/${f}`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
let fonts: Promise<[ArrayBuffer | null, ArrayBuffer | null]> | null = null;
const loadFonts = () => (fonts ??= Promise.all([
  FONT("playfair-display@5.0.0/files/playfair-display-latin-900-normal.woff"),
  FONT("inter@5.0.0/files/inter-latin-800-normal.woff"),
]));

export async function GET(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  const b = site && (await getBusiness(site.slug, String(req.nextUrl.searchParams.get("b") || "")));
  const tier = site && b ? await plaqueTier(site.slug, b) : null;
  if (!site || !b || !tier) return new Response("Not found", { status: 404 });
  const paid = (await plaquePaid(b.id)).badge;
  const [display, sans] = await loadFonts();
  const fontList = [display && { name: "Display", data: display, weight: 900 as const, style: "normal" as const }, sans && { name: "Sans", data: sans, weight: 800 as const, style: "normal" as const }].filter(Boolean) as { name: string; data: ArrayBuffer; weight: 800 | 900; style: "normal" }[];
  const name = b.name.length > 26 ? b.name.slice(0, 25) + "…" : b.name;
  const ink = "#3a2808";
  return new ImageResponse(
    (
      <div style={{ width: 600, height: 600, display: "flex", alignItems: "center", justifyContent: "center", background: "transparent", position: "relative" }}>
        <div style={{ width: 590, height: 590, borderRadius: 295, display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(145deg,#fbe7a1 0%,#d9ac44 35%,#a8781c 65%,#f3d27a 100%)", boxShadow: "0 10px 30px rgba(0,0,0,.35)" }}>
          <div style={{ width: 520, height: 520, borderRadius: 260, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", border: `6px solid ${ink}`, background: "linear-gradient(160deg,#f6dc8e,#e2b956 50%,#c9982f)", color: ink, textAlign: "center", padding: 40 }}>
            <div style={{ fontFamily: "Sans", fontSize: 22, letterSpacing: 6, textTransform: "uppercase", display: "flex" }}>{site.name}</div>
            <svg width="54" height="52" viewBox="0 0 24 23" style={{ marginTop: 8 }}><polygon points="12,0 15,8.5 24,8.7 16.9,14.1 19.4,23 12,17.8 4.6,23 7.1,14.1 0,8.7 9,8.5" fill={ink} /></svg>
            <div style={{ fontFamily: "Display", fontSize: 58, lineHeight: 1, marginTop: 2, display: "flex" }}>READERS&rsquo;</div>
            <div style={{ fontFamily: "Display", fontSize: 58, lineHeight: 1, display: "flex" }}>CHOICE</div>
            <div style={{ fontFamily: "Sans", fontSize: 30, marginTop: 12, letterSpacing: 4, display: "flex" }}>{`${RC_YEAR} · ${TIER_LABEL[tier].toUpperCase()}`}</div>
            <div style={{ width: 220, height: 3, background: ink, margin: "16px 0", display: "flex" }} />
            <div style={{ fontFamily: "Display", fontSize: name.length > 18 ? 30 : 36, lineHeight: 1.1, maxWidth: 400, display: "flex", justifyContent: "center" }}>{name}</div>
            <div style={{ fontFamily: "Sans", fontSize: 20, marginTop: 8, letterSpacing: 3, textTransform: "uppercase", display: "flex" }}>{b.city}</div>
          </div>
        </div>
        {!paid && <div style={{ position: "absolute", left: 60, top: 240, display: "flex", transform: "rotate(-30deg)", fontFamily: "Display", fontSize: 92, color: "rgba(255,255,255,.55)", border: "8px solid rgba(255,255,255,.5)", padding: "4px 24px" }}>PREVIEW</div>}
      </div>
    ),
    { width: 600, height: 600, fonts: fontList, headers: { "Cache-Control": paid ? "public, max-age=86400" : "no-store" } }
  );
}
