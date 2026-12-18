import { NextRequest } from "next/server";
import fs from "fs";
import path from "path";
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

// the paper's own logo, inlined (an <img> of an SVG can't load files from elsewhere)
function logoAt(slug: string, x: number, y: number, w: number, h: number): string {
  try {
    const raw = fs.readFileSync(path.join(process.cwd(), "public", "logos", `${slug}.svg`), "utf8");
    const vb = (raw.match(/viewBox="([^"]+)"/) || [])[1];
    const inner = raw.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "").replace(/<title>[\s\S]*?<\/title>/, "");
    return vb ? `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${vb}" preserveAspectRatio="xMidYMid meet">${inner}</svg>` : "";
  } catch { return ""; }
}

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
<rect x="290" y="40" width="500" height="230" rx="26" fill="#ffffff"/>${logoAt(site.slug, 315, 52, 450, 180) || `<text x="540" y="180" text-anchor="middle" font-family="Georgia,serif" font-size="72" font-weight="700" fill="${ink}">${x(site.name)}</text>`}
<text x="540" y="256" text-anchor="middle" font-family="Arial,sans-serif" font-size="24" font-weight="800" letter-spacing="5" fill="${acc}">${x(`${site.state.toUpperCase()} BUSINESS GUIDE`)}</text>
<rect x="340" y="310" width="400" height="400" rx="28" fill="#ffffff"/><svg x="365" y="335" width="350" height="350" viewBox="${qvb}">${qin}</svg>
<text x="540" y="810" text-anchor="middle" font-family="Georgia,serif" font-size="66" font-weight="700" fill="#ffffff">${x(nm)}</text>
<text x="540" y="885" text-anchor="middle" font-family="Arial,sans-serif" font-size="40" fill="#f5b301">${x(rt)}</text>
<text x="540" y="975" text-anchor="middle" font-family="Arial,sans-serif" font-size="38" font-weight="800" fill="${acc}">${b.claimed ? "✓ Verified business · " : ""}${x(site.domain)}</text></svg>`;
    return new Response(svg, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=3600", ...(req.nextUrl.searchParams.get("download") ? { "Content-Disposition": `attachment; filename="${b.slug}-social.svg"` } : {}) } });
  }
  if (fmt === "window" || fmt === "car") {
    const pageUrl = `https://${site.domain}/directory/listing/${b.slug}?utm_source=sticker_${fmt}`;
    const q2 = await QRCode.toString(pageUrl, { type: "svg", margin: 1, color: { dark: ink, light: "#ffffff" }, errorCorrectionLevel: "M" });
    const qin = q2.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, ""), qvb = (q2.match(/viewBox="([^"]+)"/) || [])[1] || "0 0 33 33";
    const nm = b.name.length > 30 ? `${b.name.slice(0, 29)}…` : b.name;
    const logo = (lx: number, ly: number, lw: number, lh: number) => logoAt(site.slug, lx, ly, lw, lh) || `<text x="${lx + lw / 2}" y="${ly + lh * 0.65}" text-anchor="middle" font-family="Georgia,serif" font-size="${Math.round(lh * 0.42)}" font-weight="700" fill="${ink}">${x(site.name)}</text>`;
    const guide = `${site.state.toUpperCase()} BUSINESS GUIDE`;
    const head = b.claimed ? "✓ VERIFIED BUSINESS" : "FIND US HERE";
    const svg = fmt === "window"
      ? `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1250" viewBox="0 0 1000 1250">
<rect width="1000" height="1250" rx="48" fill="#ffffff"/><rect x="18" y="18" width="964" height="1214" rx="36" fill="none" stroke="${ink}" stroke-width="10"/>
${logo(260, 50, 480, 240)}
<text x="500" y="345" text-anchor="middle" font-family="Arial,sans-serif" font-size="32" font-weight="800" letter-spacing="7" fill="${acc}">${x(guide)}</text>
<rect x="200" y="372" width="600" height="4" fill="${ink}" opacity=".15"/>
<svg x="280" y="400" width="440" height="440" viewBox="${qvb}">${qin}</svg>
<text x="500" y="915" text-anchor="middle" font-family="Georgia,serif" font-size="56" font-weight="700" fill="${ink}">${x(nm)}</text>
<text x="500" y="980" text-anchor="middle" font-family="Arial,sans-serif" font-size="34" fill="#374151">${b.rating_count ? `★ ${(b.rating_sum / b.rating_count).toFixed(1)} · ${b.rating_count} reviews · ` : ""}Scan for hours, reviews &amp; directions</text>
<rect x="210" y="1040" width="580" height="96" rx="48" fill="${b.claimed ? "#15803d" : acc}"/>
<text x="500" y="1102" text-anchor="middle" font-family="Arial,sans-serif" font-size="36" font-weight="800" fill="#ffffff">${head}</text>
<text x="500" y="1192" text-anchor="middle" font-family="Arial,sans-serif" font-size="28" font-weight="700" fill="${ink}">${x(site.domain)}</text></svg>`
      : `<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="560" viewBox="0 0 1400 560">
<rect width="1400" height="560" rx="40" fill="#ffffff"/><rect x="10" y="10" width="1380" height="540" rx="32" fill="none" stroke="${ink}" stroke-width="10"/><rect x="10" y="10" width="24" height="540" rx="12" fill="${acc}"/>
<svg x="70" y="80" width="400" height="400" viewBox="${qvb}">${qin}</svg>
${logo(530, 40, 400, 200)}
<text x="540" y="285" font-family="Arial,sans-serif" font-size="30" font-weight="800" letter-spacing="6" fill="${acc}">${x(guide)}</text>
<text x="540" y="365" font-family="Georgia,serif" font-size="52" font-weight="700" fill="${ink}">${x(nm)}</text>
<text x="540" y="425" font-family="Arial,sans-serif" font-size="32" fill="#374151">${b.claimed ? "✓ Verified business · " : ""}Scan: hours, reviews &amp; directions</text>
<text x="540" y="490" font-family="Arial,sans-serif" font-size="36" font-weight="800" fill="${ink}">${x(site.domain)}</text></svg>`;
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
