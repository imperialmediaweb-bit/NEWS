import { NextRequest } from "next/server";
import QRCode from "qrcode";
import { getSiteByDomain } from "@/config/sites";
import { getBusiness, isSpotlight, ratingOf } from "@/lib/directory";
import { expressScore } from "@/lib/express-score";
import { mockupOf } from "@/config/design-cfg";

/**
 * The badge a business puts on its own website (SVG, live: rating and score update by themselves).
 * "Verified by {Paper}" only when the owner confirmed the listing; otherwise "Find us on {Paper}".
 * Stars and review count, the Express Score and a QR code to the business's page.
 */
export const dynamic = "force-dynamic";
const x = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
export async function GET(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  const b = site ? await getBusiness(site.slug, req.nextUrl.searchParams.get("b") || "") : null;
  if (!site || !b) return new Response("Not found", { status: 404 });
  const m = mockupOf(site.slug);
  const ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  const verified = b.claimed;
  const head = isSpotlight(b) ? "FEATURED ON" : verified ? "VERIFIED BY" : "FIND US ON";
  const r = ratingOf(b);
  const score = expressScore(b).total;
  const full = r ? Math.round(r) : 0;
  const stars = Array.from({ length: 5 }, (_, i) => `<path transform="translate(${18 + i * 17} 84) scale(.62)" d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" fill="${i < full ? "#f5b301" : "#ffffff"}" opacity="${i < full ? 1 : 0.3}"/>`).join("");
  const reviews = r ? `${r.toFixed(1)} · ${b.rating_count} review${b.rating_count === 1 ? "" : "s"}` : "Be the first to review";
  const qr = await QRCode.toString(`https://${site.domain}/directory/listing/${b.slug}?utm_source=badge`, { type: "svg", margin: 0, color: { dark: ink, light: "#ffffff" }, errorCorrectionLevel: "M" });
  const qin = qr.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, ""), qvb = (qr.match(/viewBox="([^"]+)"/) || [])[1] || "0 0 33 33";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="124" viewBox="0 0 320 124" role="img" aria-label="${x(head.toLowerCase().replace(/^./, (c) => c.toUpperCase()))} ${x(site.name)}: ${x(b.name)}, ${r ? `rated ${r.toFixed(1)}` : "no reviews yet"}, Express Score ${score}">
<rect width="320" height="124" rx="10" fill="${ink}"/><rect width="6" height="124" rx="3" fill="${acc}"/>
${verified ? `<circle cx="27" cy="22" r="9" fill="#16a34a"/><path d="M22.5 22.2l3 3 5.2-5.6" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` : ""}
<text x="${verified ? 42 : 18}" y="26" font-family="Arial,Helvetica,sans-serif" font-size="10.5" font-weight="700" fill="#ffffff" opacity=".85" letter-spacing="1.6">${head}</text>
<text x="18" y="52" font-family="Georgia,serif" font-size="20" font-weight="700" fill="#ffffff">${x(site.name)}</text>
<text x="18" y="72" font-family="Arial,Helvetica,sans-serif" font-size="11.5" font-weight="700" fill="#ffffff" opacity=".9">${x(b.name.length > 30 ? `${b.name.slice(0, 29)}…` : b.name)}</text>
${stars}
<text x="106" y="96" font-family="Arial,Helvetica,sans-serif" font-size="11" fill="#ffffff" opacity=".9">${x(reviews)}</text>
<text x="18" y="115" font-family="Arial,Helvetica,sans-serif" font-size="10" font-weight="700" fill="${acc}">EXPRESS SCORE ${score}/100</text>
<rect x="212" y="12" width="100" height="100" rx="8" fill="#ffffff"/><svg x="220" y="20" width="84" height="84" viewBox="${qvb}">${qin}</svg>
</svg>`;
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=3600" } });
}
