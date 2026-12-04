import { NextRequest } from "next/server";
import { getSiteByDomain } from "@/config/sites";

/** "As featured in {paper}": a small badge customers put on their own website, linking to their article. */
export const dynamic = "force-dynamic";
const esc = (s: string) => s.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);

export async function GET(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  const name = esc(site?.name || "Express News");
  const acc = /^#[0-9a-f]{3,8}$/i.test(site?.accent || "") ? site!.accent! : "#b91c1c";
  const w = Math.max(200, 24 + name.length * 9.6);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="56" viewBox="0 0 ${w} 56" role="img" aria-label="As featured in ${name}">
<rect width="${w}" height="56" rx="6" fill="#fff" stroke="#111" stroke-width="2"/><rect x="0" y="0" width="8" height="56" rx="3" fill="${acc}"/>
<text x="20" y="22" font-family="Arial,Helvetica,sans-serif" font-size="11" font-weight="700" fill="#555" letter-spacing="1.5">AS FEATURED IN</text>
<text x="20" y="43" font-family="Georgia,serif" font-size="18" font-weight="700" fill="#111">${name}</text></svg>`;
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400" } });
}
