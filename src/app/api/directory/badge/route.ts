import { NextRequest } from "next/server";
import QRCode from "qrcode";
import { getSiteByDomain } from "@/config/sites";
import { getBusiness, isSpotlight, ratingOf } from "@/lib/directory";
import { expressScore } from "@/lib/express-score";
import { mockupOf } from "@/config/design-cfg";
import { logoAt } from "@/lib/paper-logo";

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
  const reviews = r ? `${r.toFixed(1)} (${b.rating_count})` : "New";
  const qr = await QRCode.toString(`https://${site.domain}/directory/listing/${b.slug}?utm_source=badge`, { type: "svg", margin: 0, color: { dark: ink, light: "#ffffff" }, errorCorrectionLevel: "M" });
  const qin = qr.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, ""), qvb = (qr.match(/viewBox="([^"]+)"/) || [])[1] || "0 0 33 33";
  const W = 440, H = 150;
  const logo = logoAt(site.slug, 14, 22, 122, 72) || `<text x="75" y="66" text-anchor="middle" font-family="Georgia,serif" font-size="15" font-weight="700" fill="${ink}">${x(site.name)}</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${x(head.toLowerCase().replace(/^./, (c) => c.toUpperCase()))} ${x(site.name)} ${x(site.state)} Business Guide: ${x(b.name)}, ${r ? `rated ${r.toFixed(1)}` : "no reviews yet"}, Express Score ${score}">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a6a1f"/><stop offset=".3" stop-color="#f7e08b"/><stop offset=".55" stop-color="#b8892b"/><stop offset=".8" stop-color="#f3d77a"/><stop offset="1" stop-color="#8a6a1f"/></linearGradient></defs><rect width="${W}" height="${H}" rx="14" fill="${ink}"/><rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="12" fill="none" stroke="url(#g)" stroke-width="3"/>
<rect x="8" y="8" width="134" height="${H - 22}" rx="10" fill="#ffffff"/>${logo}
<text x="75" y="${H - 30}" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="${site.state.length > 10 ? 6.5 : 7.5}" font-weight="800" letter-spacing=".4" fill="${acc}">${x(site.state.toUpperCase())} BUSINESS GUIDE</text>
${verified ? `<circle cx="163" cy="27" r="9" fill="url(#g)"/><path d="M158.5 27.2l3 3 5.2-5.6" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` : ""}
<text x="${verified ? 178 : 156}" y="31" font-family="Arial,Helvetica,sans-serif" font-size="11" font-weight="800" fill="#f3d77a" letter-spacing="1.4">${head}</text>
<text x="156" y="58" font-family="Georgia,serif" font-size="${b.name.length > 16 ? 13.5 : 16}" font-weight="700" fill="#ffffff">${x(b.name.length > 21 ? `${b.name.slice(0, 20)}…` : b.name)}</text>
${stars.replace(/translate\((\d+) 84\)/g, (_m, px) => `translate(${Number(px) + 138} 68)`)}
<text x="246" y="81" font-family="Arial,Helvetica,sans-serif" font-size="11" fill="#ffffff" opacity=".9">${x(reviews)}</text>
<rect x="156" y="98" width="128" height="26" rx="13" fill="url(#g)"/><text x="220" y="115.5" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="11" font-weight="800" fill="${ink}">EXPRESS SCORE ${score}</text>
<rect x="${W - 132}" y="12" width="120" height="120" rx="10" fill="#ffffff"/><svg x="${W - 124}" y="20" width="104" height="104" viewBox="${qvb}">${qin}</svg>
</svg>`;
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=3600" } });
}
