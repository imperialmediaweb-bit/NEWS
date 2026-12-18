import { NextRequest } from "next/server";
import QRCode from "qrcode";
import { getSiteByDomain } from "@/config/sites";
import { getBusiness } from "@/lib/directory";
import { mockupOf } from "@/config/design-cfg";

/**
 * Printable "Review us" QR code for a business: SVG, links to its review form.
 * ?format=sign returns a ready-to-print counter sign (SVG, letter size).
 */
export const dynamic = "force-dynamic";
const x = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

export async function GET(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  const b = site ? await getBusiness(site.slug, req.nextUrl.searchParams.get("b") || "") : null;
  if (!site || !b) return new Response("Not found", { status: 404 });
  const url = `https://${site.domain}/directory/listing/${b.slug}?utm_source=qr#review`;
  const m = mockupOf(site.slug);
  const ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  const qr = await QRCode.toString(url, { type: "svg", margin: 1, color: { dark: ink, light: "#ffffff" }, errorCorrectionLevel: "M" });
  // window and car stickers: the QR opens the business's page (hours, reviews, directions)
  const fmt = req.nextUrl.searchParams.get("format");
  // a square post for Facebook / Instagram: "Find us on {Paper}" with the rating and the QR
  if (fmt === "social") {
    const pageUrl = `https://${site.domain}/directory/listing/${b.slug}?utm_source=social`;
    const q3 = await QRCode.toString(pageUrl, { type: "svg", margin: 1, color: { dark: ink, light: "#ffffff" }, errorCorrectionLevel: "M" });
    const qin = q3.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, ""), qvb = (q3.match(/viewBox="([^"]+)"/) || [])[1] || "0 0 33 33";
    const nm = b.name.length > 26 ? `${b.name.slice(0, 25)}…` : b.name;
    const rt = b.rating_count ? `★ ${(b.rating_sum / b.rating_count).toFixed(1)} from ${b.rating_count} reader review${b.rating_count === 1 ? "" : "s"}` : "Leave us a review!";
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080" viewBox="0 0 1080 1080">
<rect width="1080" height="1080" fill="${ink}"/><rect y="1040" width="1080" height="40" fill="${acc}"/>
<text x="540" y="150" text-anchor="middle" font-family="Arial,sans-serif" font-size="40" font-weight="700" letter-spacing="10" fill="#ffffff" opacity=".8">${b.claimed ? "VERIFIED BY" : "FIND US ON"}</text>
<text x="540" y="245" text-anchor="middle" font-family="Georgia,serif" font-size="92" font-weight="700" fill="#ffffff">${x(site.name)}</text>
<rect x="340" y="310" width="400" height="400" rx="28" fill="#ffffff"/><svg x="365" y="335" width="350" height="350" viewBox="${qvb}">${qin}</svg>
<text x="540" y="810" text-anchor="middle" font-family="Georgia,serif" font-size="66" font-weight="700" fill="#ffffff">${x(nm)}</text>
<text x="540" y="885" text-anchor="middle" font-family="Arial,sans-serif" font-size="40" fill="#f5b301">${x(rt)}</text>
<text x="540" y="975" text-anchor="middle" font-family="Arial,sans-serif" font-size="38" font-weight="800" fill="${acc}">${x(site.domain)}</text></svg>`;
    return new Response(svg, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=3600", ...(req.nextUrl.searchParams.get("download") ? { "Content-Disposition": `attachment; filename="${b.slug}-social.svg"` } : {}) } });
  }
  if (fmt === "window" || fmt === "car") {
    const pageUrl = `https://${site.domain}/directory/listing/${b.slug}?utm_source=sticker_${fmt}`;
    const q2 = await QRCode.toString(pageUrl, { type: "svg", margin: 1, color: { dark: ink, light: "#ffffff" }, errorCorrectionLevel: "M" });
    const qin = q2.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, ""), qvb = (q2.match(/viewBox="([^"]+)"/) || [])[1] || "0 0 33 33";
    const nm = b.name.length > 30 ? `${b.name.slice(0, 29)}…` : b.name;
    const svg = fmt === "window"
      ? `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1250" viewBox="0 0 1000 1250">
<rect width="1000" height="1250" rx="48" fill="#ffffff"/><rect x="18" y="18" width="964" height="1214" rx="36" fill="none" stroke="${ink}" stroke-width="10"/>
<rect x="18" y="18" width="964" height="210" rx="36" fill="${ink}"/><rect x="18" y="190" width="964" height="38" fill="${ink}"/><rect x="18" y="228" width="964" height="12" fill="${acc}"/>
<text x="500" y="105" text-anchor="middle" font-family="Arial,sans-serif" font-size="34" font-weight="700" letter-spacing="8" fill="#ffffff" opacity=".85">${b.claimed ? "VERIFIED BY" : "FIND US ON"}</text>
<text x="500" y="180" text-anchor="middle" font-family="Georgia,serif" font-size="70" font-weight="700" fill="#ffffff">${x(site.name)}</text>
<svg x="230" y="300" width="540" height="540" viewBox="${qvb}">${qin}</svg>
<text x="500" y="920" text-anchor="middle" font-family="Georgia,serif" font-size="58" font-weight="700" fill="${ink}">${x(nm)}</text>
<text x="500" y="995" text-anchor="middle" font-family="Arial,sans-serif" font-size="36" fill="#374151">${b.rating_count ? `★ ${(b.rating_sum / b.rating_count).toFixed(1)} · ${b.rating_count} reviews · ` : ""}Scan for hours, reviews &amp; directions</text>
<rect x="250" y="1060" width="500" height="88" rx="44" fill="${acc}"/>
<text x="500" y="1117" text-anchor="middle" font-family="Arial,sans-serif" font-size="34" font-weight="800" fill="#ffffff">${x(site.domain)}</text></svg>`
      : `<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="560" viewBox="0 0 1400 560">
<rect width="1400" height="560" rx="40" fill="${ink}"/><rect x="0" y="0" width="22" height="560" fill="${acc}"/>
<rect x="60" y="60" width="440" height="440" rx="24" fill="#ffffff"/><svg x="80" y="80" width="400" height="400" viewBox="${qvb}">${qin}</svg>
<text x="560" y="140" font-family="Arial,sans-serif" font-size="34" font-weight="700" letter-spacing="7" fill="#ffffff" opacity=".8">${b.claimed ? "VERIFIED BY" : "FIND US ON"}</text>
<text x="560" y="225" font-family="Georgia,serif" font-size="80" font-weight="700" fill="#ffffff">${x(site.name)}</text>
<text x="560" y="320" font-family="Georgia,serif" font-size="52" font-weight="700" fill="#ffffff">${x(nm)}</text>
<text x="560" y="390" font-family="Arial,sans-serif" font-size="34" fill="#ffffff" opacity=".85">Scan: hours, reviews &amp; directions</text>
<text x="560" y="470" font-family="Arial,sans-serif" font-size="38" font-weight="800" fill="${acc}">${x(site.domain)}</text></svg>`;
    return new Response(svg, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400", ...(req.nextUrl.searchParams.get("download") ? { "Content-Disposition": `attachment; filename="${b.slug}-${fmt}-sticker.svg"` } : {}) } });
  }
  if (req.nextUrl.searchParams.get("format") !== "sign") return new Response(qr, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400" } });
  const inner = qr.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
  const vb = (qr.match(/viewBox="([^"]+)"/) || [])[1] || "0 0 33 33";
  const sign = `<svg xmlns="http://www.w3.org/2000/svg" width="850" height="1100" viewBox="0 0 850 1100">
<rect width="850" height="1100" fill="#ffffff"/><rect width="850" height="150" fill="${ink}"/><rect y="150" width="850" height="10" fill="${acc}"/>
<text x="425" y="95" text-anchor="middle" font-family="Georgia,serif" font-size="54" font-weight="700" fill="#ffffff">${x(site.name)}</text>
<text x="425" y="250" text-anchor="middle" font-family="Arial,sans-serif" font-size="52" font-weight="800" fill="${ink}">Enjoyed your visit?</text>
<text x="425" y="320" text-anchor="middle" font-family="Arial,sans-serif" font-size="34" fill="#333">Review ${x(b.name.slice(0, 34))}</text>
<svg x="225" y="370" width="400" height="400" viewBox="${vb}">${inner}</svg>
<text x="425" y="830" text-anchor="middle" font-family="Arial,sans-serif" font-size="30" font-weight="700" fill="${acc}">Scan with your phone camera</text>
<text x="425" y="880" text-anchor="middle" font-family="Arial,sans-serif" font-size="24" fill="#555">It takes one minute. Honest reviews help ${x(b.city)} neighbors.</text>
<text x="425" y="1050" text-anchor="middle" font-family="Arial,sans-serif" font-size="20" fill="#888">${x(site.domain)}</text></svg>`;
  return new Response(sign, { headers: { "Content-Type": "image/svg+xml", "Content-Disposition": `inline; filename="review-${b.slug}.svg"`, "Cache-Control": "public, max-age=86400" } });
}
