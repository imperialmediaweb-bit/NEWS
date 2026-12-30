import { ImageResponse } from "next/og";
import { siteFromHeaders } from "@/lib/topic-page";
import { dealsTheme } from "@/lib/deals/theme";
import { EDGE_OF, HALF } from "@/components/deals/shape";

/** 1200x630 picture of the paper's coupon logo: what Facebook, WhatsApp and Google show when the coupon pages are shared. */
export const dynamic = "force-dynamic";
const FONT = (f: string) => fetch(`https://cdn.jsdelivr.net/npm/@fontsource/${f}`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
let fonts: Promise<[ArrayBuffer | null, ArrayBuffer | null]> | null = null;

export async function GET(req: Request) {
  const site = siteFromHeaders(), game = new URL(req.url).searchParams.get("p") === "worth-it";
  const [display, sans] = await (fonts ??= Promise.all([FONT("playfair-display@5.0.0/files/playfair-display-latin-700-normal.woff"), FONT("inter@5.0.0/files/inter-latin-600-normal.woff")]));
  if (!display || !sans) fonts = null;
  const list = [display && { name: "Display", data: display, weight: 700 as const }, sans && { name: "Sans", data: sans, weight: 600 as const }].filter(Boolean) as { name: string; data: ArrayBuffer; weight: 600 | 700 }[];
  const ink = String((dealsTheme(site) as Record<string, string>)["--ink"]), [edge, cut, x, y] = EDGE_OF(site.slug);
  const half = (s: number) => `<g transform="scale(1 ${s}) rotate(5)"><path d="${HALF}" fill="url(#g)" stroke="#5e3d08" stroke-width=".5"/><ellipse cx="27" cy="11" rx="10" ry="6.4" transform="rotate(14 27 11)" fill="none" stroke="#5e3d08" stroke-width="4"/><ellipse cx="27" cy="11" rx="10" ry="6.4" transform="rotate(14 27 11)" fill="none" stroke="url(#g)" stroke-width="3"/></g>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 0 196 120" width="588" height="360"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset=".45" stop-color="#dda63a"/><stop offset="1" stop-color="#9c6a16"/></linearGradient></defs><path d="${edge}" fill="#fbf0d9" stroke="#d9a441" stroke-width=".9"/><path d="${cut}" fill="none" stroke="#c28a2b" stroke-width="1.1" stroke-dasharray="3.6 2.6"/><g transform="translate(${x - 9} ${y - 7}) rotate(42) translate(41 0)">${half(1)}${half(-1)}<circle r="1.5" fill="#5e3d08"/></g></svg>`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", backgroundColor: ink, backgroundImage: "linear-gradient(rgba(4,8,12,.2), rgba(4,8,12,.62))", color: "#fbf0d9", fontFamily: "Sans" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`} width={464} height={284} alt="" />
        <div style={{ display: "flex", marginTop: 14, fontFamily: "Display", fontSize: 32, letterSpacing: 12, color: "#e2ae4c" }}>{site.state.toUpperCase()}</div>
        <div style={{ display: "flex", fontFamily: "Display", fontSize: 98, lineHeight: 1.15 }}>Coupons<span style={{ color: "#e2ae4c", margin: "0 24px" }}>&amp;</span>Deals</div>
        <div style={{ display: "flex", marginTop: 12, fontSize: 32, color: "#fff" }}>{game ? "Is this deal worth it? Five a day" : "Real or fake? Check a coupon before you tap"}</div>
      </div>
    ),
    { width: 1200, height: 630, fonts: list.length ? list : undefined, headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } },
  );
}
