import { NextRequest, NextResponse } from "next/server";
import { getSiteByDomain } from "@/config/sites";
import { affiliateRule } from "@/config/affiliates";
import { countClick } from "@/lib/partner-clicks";

export const dynamic = "force-dynamic";

/** {link, spot, path} -> one click on a partner's link, counted once a day per person. No bots. */
export async function POST(req: NextRequest) {
  const ua = req.headers.get("user-agent") || "";
  if (!ua || /bot|crawl|spider|slurp|headless|preview|fetch|python|curl/i.test(ua)) return NextResponse.json({ ok: true });
  const site = getSiteByDomain((req.headers.get("host") || "").split(":")[0].replace(/^www\./, ""));
  const b = (await req.json().catch(() => ({}))) as { link?: string; spot?: string; path?: string };
  const pid = site ? affiliateRule(site.slug, "").pid : null, link = String(b.link || ""), spot = String(b.spot || ""), path = String(b.path || "");
  if (!site || !pid || !/^\d{4,12}$/.test(link) || !/^[a-z0-9_-]{0,64}$/.test(spot) || !/^\/[\w\/.-]{0,199}$/.test(path)) return NextResponse.json({ ok: false }, { status: 400 });
  const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  const ok = await countClick({ site: site.slug, pid: String(pid), link, spot: spot.replace(`${site.slug}_`, ""), path, who: `${process.env.CRON_SECRET || ""}|${ip}|${ua}` }).catch(() => false);
  return NextResponse.json({ ok });
}
