import { logoAt } from "@/lib/paper-logo";

/**
 * The kit's printables as SVG: the paper's AI artwork as the background (when made), and on top,
 * in exact type, the paper's logo, its Business Guide name, the business, its rating and a real QR code.
 */
const x = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
export type KitData = {
  siteSlug: string; siteName: string; domain: string; state: string; ink: string; acc: string;
  name: string; claimed: boolean; rating: number | null; reviews: number; qrInner: string; qrViewBox: string; art: string | null;
};

const stars = (cx: number, y: number, size: number, rating: number | null) => {
  const full = rating ? Math.round(rating) : 0, w = size * 1.15;
  return Array.from({ length: 5 }, (_, i) => `<path transform="translate(${cx - (w * 5) / 2 + i * w} ${y}) scale(${size / 24})" d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" fill="${i < full ? "#f5b301" : "#d1d5db"}"/>`).join("");
};

export function kitSvg(kind: "window" | "car" | "social" | "door" | "tent" | "card", d: KitData): string {
  const guide = `${d.state.toUpperCase()} BUSINESS GUIDE`;
  const head = d.claimed ? "VERIFIED BUSINESS" : "FIND US HERE";
  const rate = d.rating ? `${d.rating.toFixed(1)} · ${d.reviews} reader review${d.reviews === 1 ? "" : "s"}` : "Scan to leave the first review";
  const nm = (n: number) => (d.name.length > n ? `${d.name.slice(0, n - 1)}…` : d.name);
  const logo = (lx: number, ly: number, lw: number, lh: number) => logoAt(d.siteSlug, lx, ly, lw, lh) || `<text x="${lx + lw / 2}" y="${ly + lh * 0.65}" text-anchor="middle" font-family="Georgia,serif" font-size="${Math.round(lh * 0.4)}" font-weight="700" fill="${d.ink}">${x(d.siteName)}</text>`;
  const qr = (qx: number, qy: number, s: number) => `<svg x="${qx}" y="${qy}" width="${s}" height="${s}" viewBox="${d.qrViewBox}">${d.qrInner}</svg>`;
  const pill = (cx: number, y: number, w: number, h: number, fs: number) => `<rect x="${cx - w / 2}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${d.claimed ? "#15803d" : d.acc}"/><text x="${cx}" y="${y + h * 0.66}" text-anchor="middle" font-family="Arial,sans-serif" font-size="${fs}" font-weight="800" letter-spacing="2" fill="#ffffff">${d.claimed ? "✓ " : ""}${head}</text>`;
  const shadow = `<defs><filter id="sh" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="10" stdDeviation="18" flood-color="#000" flood-opacity=".28"/></filter>
<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a6a1f"/><stop offset=".28" stop-color="#f7e08b"/><stop offset=".5" stop-color="#b8892b"/><stop offset=".72" stop-color="#f3d77a"/><stop offset="1" stop-color="#8a6a1f"/></linearGradient>
<linearGradient id="goldText" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a7418"/><stop offset=".5" stop-color="#6e4f0c"/><stop offset="1" stop-color="#8a6512"/></linearGradient>
<radialGradient id="shine" cx=".32" cy=".25" r=".7"><stop offset="0" stop-color="#ffffff" stop-opacity=".55"/><stop offset=".45" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
<linearGradient id="ivory" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf8"/><stop offset="1" stop-color="#f5eedd"/></linearGradient></defs>`;
  const now = new Date(), year = now.getUTCMonth() >= 11 ? now.getUTCFullYear() + 1 : now.getUTCFullYear();
  // ivory card with a double gold rule
  const card = (cx: number, cy: number, w: number, h: number, r: number) => `<rect x="${cx}" y="${cy}" width="${w}" height="${h}" rx="${r}" fill="url(#ivory)" filter="url(#sh)"/><rect x="${cx + 14}" y="${cy + 14}" width="${w - 28}" height="${h - 28}" rx="${r - 10}" fill="none" stroke="url(#gold)" stroke-width="6"/><rect x="${cx + 26}" y="${cy + 26}" width="${w - 52}" height="${h - 52}" rx="${r - 18}" fill="none" stroke="url(#gold)" stroke-width="1.6"/>`;
  // gold medallion: VERIFIED · year
  const laurel = (cx: number, cy: number, r: number) => {
    const R = r * 1.14, out: string[] = [];
    for (let j = 0; j < 8; j++) {
      const deg = 125 + j * 16, a = (deg * Math.PI) / 180; // left side, from upper left down to the bottom
      for (const side of [1, -1]) {
        const px = cx + side * R * Math.cos(a), py = cy + R * Math.sin(a) * -1 * -1;
        const rot = side === 1 ? deg - 90 + 25 : 90 - deg - 25;
        out.push(`<ellipse cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" rx="${(r * 0.085).toFixed(1)}" ry="${(r * 0.2).toFixed(1)}" transform="rotate(${rot.toFixed(0)} ${px.toFixed(1)} ${py.toFixed(1)})" fill="url(#gold)"/>`);
      }
    }
    return out.join("");
  };
  const seal = (cx: number, cy: number, r: number) => `<g>${laurel(cx, cy, r)}<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#gold)" filter="url(#sh)"/><circle cx="${cx}" cy="${cy}" r="${r * 0.86}" fill="${d.ink}"/><circle cx="${cx}" cy="${cy}" r="${r * 0.8}" fill="none" stroke="url(#gold)" stroke-width="${r * 0.03}" stroke-dasharray="${r * 0.04} ${r * 0.04}"/>
<path transform="translate(${cx - r * 0.17} ${cy - r * 0.62}) scale(${(r * 0.34) / 24})" d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" fill="url(#gold)"/>
<text x="${cx}" y="${cy + r * 0.1}" text-anchor="middle" font-family="Georgia,serif" font-size="${r * 0.27}" font-weight="700" letter-spacing="${r * 0.02}" fill="url(#gold)">${d.claimed ? "VERIFIED" : "LISTED"}</text>
<text x="${cx}" y="${cy + r * 0.45}" text-anchor="middle" font-family="Georgia,serif" font-size="${r * 0.3}" font-weight="700" fill="#ffffff">${year}</text><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#shine)"/></g>`;
  // gold ribbon with notched ends in place of the flat pill
  const ribbon = (cx: number, y: number, w: number, h: number, fs: number) => {
    const l = cx - w / 2, r = cx + w / 2, n = h * 0.35;
    return `<path d="M${l - n * 1.6} ${y + h * 0.18} h${n * 2.2} v${h} h-${n * 2.2} l${n} -${h / 2} z" fill="${d.ink}" opacity=".9"/><path d="M${r + n * 1.6} ${y + h * 0.18} h-${n * 2.2} v${h} h${n * 2.2} l-${n} -${h / 2} z" fill="${d.ink}" opacity=".9"/>
<rect x="${l}" y="${y}" width="${w}" height="${h}" fill="url(#gold)" filter="url(#sh)"/><rect x="${l + 6}" y="${y + 6}" width="${w - 12}" height="${h - 12}" fill="none" stroke="${d.ink}" stroke-opacity=".35" stroke-width="1.5"/>
<text x="${cx}" y="${y + h * 0.64}" text-anchor="middle" font-family="Georgia,serif" font-size="${fs}" font-weight="700" letter-spacing="3" fill="${d.ink}">${d.claimed ? "✓ VERIFIED BUSINESS" : "FIND US ONLINE"}</text>`;
  };
  if (kind === "door") {
    // round door decal, like the ones by the entrance: logo, Business Guide, verified, QR
    const W = 1000, H = 1000;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${shadow}
<circle cx="500" cy="500" r="495" fill="${d.ink}"/><circle cx="500" cy="500" r="488" fill="none" stroke="url(#gold)" stroke-width="8"/><circle cx="500" cy="500" r="412" fill="url(#ivory)" stroke="url(#gold)" stroke-width="10"/><circle cx="500" cy="500" r="398" fill="none" stroke="url(#gold)" stroke-width="2"/>
<path id="arcBot" d="M 59 500 A 441 441 0 0 0 941 500" fill="none"/><path id="arcTop" d="M 59 500 A 441 441 0 0 1 941 500" fill="none"/>
<text font-family="Georgia,serif" font-size="32" font-weight="700" letter-spacing="8" fill="url(#gold)" dominant-baseline="middle"><textPath href="#arcBot" startOffset="50%" text-anchor="middle">${x(guide)}</textPath></text>
<text font-family="Georgia,serif" font-size="32" font-weight="700" letter-spacing="8" fill="url(#gold)" dominant-baseline="middle"><textPath href="#arcTop" startOffset="50%" text-anchor="middle">${d.claimed ? "★ VERIFIED BUSINESS ★" : "★ FIND US ONLINE ★"}</textPath></text>
${logo(310, 120, 380, 170)}
${ribbon(500, 298, 400, 64, 24)}
${qr(350, 388, 300)}
<text x="500" y="740" text-anchor="middle" font-family="Georgia,serif" font-size="${d.name.length > 24 ? 32 : 40}" font-weight="700" fill="url(#goldText)">${x(nm(32))}</text>
<text x="500" y="790" text-anchor="middle" font-family="Arial,sans-serif" font-size="26" fill="#374151">Scan for reviews &amp; hours · ${year}</text></svg>`;
  }
  if (kind === "tent") {
    // table tent: print, fold in the middle; the top half is upside down so both sides read from the table
    const W = 1100, H = 1700, half = (rot: boolean) => `<g${rot ? ` transform="rotate(180 550 425)"` : ""}>
${card(40, 40, 1020, 770, 30)}
${logo(80, 70, 360, 150)}
<text x="270" y="270" text-anchor="middle" font-family="Arial,sans-serif" font-size="19" font-weight="800" letter-spacing="4" fill="${d.acc}">${x(guide)}</text>
<text x="80" y="400" font-family="Georgia,serif" font-size="60" font-weight="700" fill="url(#goldText)">Enjoyed your visit?</text>
<text x="80" y="470" font-family="Arial,sans-serif" font-size="34" fill="#374151">Scan and leave us a quick review</text>
${stars(260, 520, 40, null).replace(/#d1d5db/g, "#f5b301")}
${ribbon(290, 636, 400, 70, 25)}
${qr(640, 230, 380)}
<text x="830" y="660" text-anchor="middle" font-family="Arial,sans-serif" font-size="26" font-weight="700" fill="${d.ink}">${x(d.domain)}</text></g>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${shadow}<rect width="${W}" height="${H}" fill="#ffffff"/>
${half(true)}<line x1="0" y1="850" x2="${W}" y2="850" stroke="#9ca3af" stroke-width="3" stroke-dasharray="14 12"/><text x="${W / 2}" y="840" text-anchor="middle" font-family="Arial,sans-serif" font-size="18" fill="#9ca3af">fold here</text>
<g transform="translate(0 850)">${half(false)}</g></svg>`;
  }
  if (kind === "card") {
    // leave-behind card, 3.5 x 2 in: tradespeople hand it over after the job
    const W = 1050, H = 600;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
${shadow}<rect width="${W}" height="${H}" rx="24" fill="url(#ivory)"/><rect x="0" y="0" width="${W}" height="${H}" rx="24" fill="none" stroke="${d.ink}" stroke-width="10"/><rect x="14" y="14" width="${W - 28}" height="${H - 88}" rx="14" fill="none" stroke="url(#gold)" stroke-width="3"/><rect x="0" y="${H - 60}" width="${W}" height="60" fill="${d.ink}"/><rect x="0" y="${H - 62}" width="${W}" height="4" fill="url(#gold)"/>
<text x="40" y="95" font-family="Georgia,serif" font-size="50" font-weight="700" fill="url(#goldText)">Thank you!</text>
<text x="40" y="150" font-family="Arial,sans-serif" font-size="28" fill="#374151">How did we do? Scan to leave a review.</text>
<text x="40" y="235" font-family="Georgia,serif" font-size="${d.name.length > 24 ? 28 : 36}" font-weight="700" fill="${d.ink}">${x(nm(32))}</text>
${stars(165, 265, 34, null).replace(/#d1d5db/g, "#f5b301")}
${logo(40, 335, 300, 120)}
${seal(470, 400, 62)}
<text x="30" y="${H - 22}" font-family="Arial,sans-serif" font-size="18" font-weight="800" letter-spacing="2" fill="#ffffff">${d.claimed ? "✓ VERIFIED · " : ""}${x(guide)}</text>
${qr(660, 60, 340)}
<text x="830" y="${H - 22}" text-anchor="middle" font-family="Arial,sans-serif" font-size="22" font-weight="700" fill="#ffffff">${x(d.domain)}</text></svg>`;
  }
  if (kind === "window") {
    const W = 1000, H = 1500, bg = d.art ? `<image href="${d.art}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice"/>` : `<rect width="${W}" height="${H}" fill="${d.ink}"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${shadow}${bg}
${card(120, 230, 760, 1040, 40)}
${logo(260, 262, 480, 190)}
<text x="500" y="490" text-anchor="middle" font-family="Arial,sans-serif" font-size="27" font-weight="800" letter-spacing="7" fill="${d.acc}">${x(guide)}</text>
<rect x="300" y="510" width="400" height="3" fill="${d.ink}" opacity=".15"/>
${qr(320, 540, 360)}
<text x="500" y="975" text-anchor="middle" font-family="Georgia,serif" font-size="${d.name.length > 26 ? 40 : 50}" font-weight="700" fill="url(#goldText)">${x(nm(34))}</text>
${stars(500, 1000, 34, d.rating)}
<text x="500" y="1080" text-anchor="middle" font-family="Arial,sans-serif" font-size="28" fill="#374151">${x(rate)}</text>
${ribbon(500, 1115, 520, 82, 31)}
${seal(500, 118, 92)}
<text x="500" y="1245" text-anchor="middle" font-family="Arial,sans-serif" font-size="26" font-weight="700" fill="${d.ink}">${x(d.domain)}</text></svg>`;
  }
  if (kind === "car") {
    const W = 1500, H = 1000, bg = d.art ? `<image href="${d.art}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice"/>` : `<rect width="${W}" height="${H}" fill="${d.ink}"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${shadow}${bg}
${card(90, 150, 1320, 700, 44)}
${qr(150, 225, 550)}
${logo(760, 190, 560, 210)}
<text x="1040" y="440" text-anchor="middle" font-family="Arial,sans-serif" font-size="30" font-weight="800" letter-spacing="7" fill="${d.acc}">${x(guide)}</text>
<text x="1040" y="540" text-anchor="middle" font-family="Georgia,serif" font-size="${d.name.length > 20 ? 42 : 58}" font-weight="700" fill="url(#goldText)">${x(nm(30))}</text>
${stars(1040, 568, 36, d.rating)}
<text x="1040" y="655" text-anchor="middle" font-family="Arial,sans-serif" font-size="30" fill="#374151">${x(rate)}</text>
${ribbon(1040, 688, 500, 78, 29)}
${seal(1335, 175, 100)}
<text x="1040" y="822" text-anchor="middle" font-family="Arial,sans-serif" font-size="30" font-weight="800" fill="${d.ink}">${x(d.domain)}</text></svg>`;
  }
  const W = 1080, H = 1080, bg = d.art ? `<image href="${d.art}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice"/>` : `<rect width="${W}" height="${H}" fill="${d.ink}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${shadow}${bg}
${card(140, 110, 800, 860, 44)}
${logo(300, 135, 480, 170)}
<text x="540" y="345" text-anchor="middle" font-family="Arial,sans-serif" font-size="25" font-weight="800" letter-spacing="6" fill="${d.acc}">${x(guide)}</text>
${ribbon(540, 368, 470, 70, 26)}
${qr(395, 470, 290)}
${seal(915, 135, 100)}
<text x="540" y="830" text-anchor="middle" font-family="Georgia,serif" font-size="50" font-weight="700" fill="url(#goldText)">${x(nm(26))}</text>
${stars(540, 852, 30, d.rating)}
<text x="540" y="935" text-anchor="middle" font-family="Arial,sans-serif" font-size="26" fill="#374151">${x(rate)} · ${x(d.domain)}</text></svg>`;
}
