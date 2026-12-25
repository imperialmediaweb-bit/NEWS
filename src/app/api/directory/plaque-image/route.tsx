import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import { getSiteByDomain } from "@/config/sites";
import { getBusiness } from "@/lib/directory";
import { catBySlug } from "@/lib/directory-categories";
import { plaqueTier, plaquePaid, TIER_LABEL } from "@/lib/plaque";
import { RC_YEAR } from "@/lib/readers-choice";

/** The finished plaque as one 1024x1536 picture, to post on Facebook, Instagram or Google. Watermarked until bought. */
const FONT = (f: string) => fetch(`https://cdn.jsdelivr.net/npm/@fontsource/${f}`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
let fonts: Promise<[ArrayBuffer | null, ArrayBuffer | null, ArrayBuffer | null]> | null = null;
const loadFonts = () => (fonts ??= Promise.all([
  FONT("playfair-display@5.0.0/files/playfair-display-latin-900-normal.woff"),
  FONT("playfair-display@5.0.0/files/playfair-display-latin-900-italic.woff"),
  FONT("playfair-display@5.0.0/files/playfair-display-latin-700-normal.woff"),
]));

export async function GET(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  const b = site && (await getBusiness(site.slug, String(req.nextUrl.searchParams.get("b") || "")));
  const tier = site && b ? await plaqueTier(site.slug, b) : null;
  if (!site || !b || !tier) return new Response("Not found", { status: 404 });
  const paid = (await plaquePaid(b.id)).print;
  const [d900, d900i, d700] = await loadFonts();
  const fontList = [
    d900 && { name: "P", data: d900, weight: 900 as const, style: "normal" as const },
    d900i && { name: "P", data: d900i, weight: 900 as const, style: "italic" as const },
    d700 && { name: "P", data: d700, weight: 700 as const, style: "normal" as const },
  ].filter(Boolean) as { name: string; data: ArrayBuffer; weight: 700 | 900; style: "normal" | "italic" }[];
  const W = 1024, cq = W / 100; // same proportions as the page (cqw units)
  const cat = catBySlug(b.category);
  const field = cat ? cat.one.replace(/^./, (c) => c.toUpperCase()) : "";
  const nameSize = b.name.length > 34 ? 5.2 : b.name.length > 24 ? 6.4 : b.name.length > 16 ? 7.6 : 8.8;
  const ink = "#3a2808", glow = "0 1px 0 rgba(255,244,205,.75)";
  const line = (top: number, size: number, text: string, o: Record<string, string | number> = {}) => (
    <div style={{ position: "absolute", left: "16%", right: "16%", top: `${top}%`, display: "flex", justifyContent: "center", textAlign: "center", fontFamily: "P", fontWeight: 700, fontSize: size * cq, color: ink, textShadow: glow, ...o }}>{text}</div>
  );
  return new ImageResponse(
    (
      <div style={{ width: W, height: 1536, display: "flex", position: "relative" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`https://${site.domain}/plaque/readers-choice.jpg`} width={W} height={1536} style={{ position: "absolute", inset: 0 }} alt="" />
        {line(31.2, 2.5, site.name.toUpperCase(), { letterSpacing: ".32em" })}
        {line(35, 6.6, "READERS\u2019 CHOICE", { fontWeight: 900, letterSpacing: ".03em", left: "10%", right: "10%", whiteSpace: "nowrap" })}
        {line(41.4, 2.9, `${RC_YEAR} · ${TIER_LABEL[tier].toUpperCase()}`, { fontWeight: 900, letterSpacing: ".2em", left: "10%", right: "10%", whiteSpace: "nowrap" })}
        <div style={{ position: "absolute", left: "27%", width: "46%", top: "47%", height: 3, display: "flex", background: "linear-gradient(90deg,transparent,#6b4d14,transparent)" }} />
        <div style={{ position: "absolute", left: "16%", right: "16%", top: "50%", height: "13%", display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", fontFamily: "P", fontWeight: 900, fontStyle: "italic", fontSize: nameSize * cq, lineHeight: 1.05, color: ink, textShadow: glow }}>{b.name}</div>
        <div style={{ position: "absolute", left: "35%", width: "30%", top: "64.5%", height: 3, display: "flex", background: "linear-gradient(90deg,transparent,#6b4d14,transparent)" }} />
        {line(66.6, 3.5, field)}
        {line(70.6, 2.4, `${b.city}, ${site.state}`.toUpperCase(), { letterSpacing: ".32em" })}
        {line(77.4, 2.1, "VOTED BY READERS", { fontWeight: 900, letterSpacing: ".32em", left: "33%", right: "33%" })}
        {!paid && <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 1536, display: "flex", alignItems: "center", justifyContent: "center" }}><div style={{ display: "flex", transform: "rotate(-32deg)", fontFamily: "P", fontWeight: 900, fontSize: 150, color: "rgba(255,255,255,.3)", border: "10px solid rgba(255,255,255,.25)", padding: "8px 40px" }}>PREVIEW</div></div>}
      </div>
    ),
    { width: W, height: 1536, fonts: fontList, headers: { "Cache-Control": paid ? "public, max-age=3600" : "no-store" } }
  );
}
