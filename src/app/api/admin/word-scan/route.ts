import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Read only: words the old name repair damaged ("Wheat happened", "White many bears", "Utahns rising debt").
 *   GET /api/admin/word-scan?days=30[&re=<postgres regex>]   (Authorization: Bearer CRON_SECRET)
 * Machine-written stories only; answers the site, the slug and each match with its surroundings.
 */
const PEOPLE = "Californians|Oklahomans|Montanans|Iowans|Alaskans|Mainers|Utahns|Dakotans|Louisianans|Minnesotans|Alabamians|Nebraskans|Nevadans|Kansans|Texans|Georgians|Floridians|Virginians|Arizonans|Coloradans|Hawaiians|Idahoans|Hoosiers|Kentuckians|Tennesseans|Vermonters|Wyomingites|Ohioans|Oregonians|Pennsylvanians|Michiganders|Mississippians|Missourians|Marylanders|Delawareans|Cubans|Israelis|Philadelphians|Chicagoans|Bostonians";
const DEFAULT = [
  "\\mWheat (we|happened|is|are|was|were|does|did|to|you|this|can|do|has|have|time|caused|will)\\M",
  "\\mWhere there (any|a|other|more|no|serious)\\M",
  "\\mWhite (the|it|he|she|they|no|this|some|many|most|officials|police|a|an|there)\\M",
  "\\mNew Years (Eve|Day)\\M",
  "\\m(Comm-ission|Archinect|Sherriff|Othopaedic|Affiity)\\M",
  `\\m(${PEOPLE}) (first|second|third|largest|biggest|new|governor|attorney|state|supreme|capital|economy|health|roads|schools|law|housing|population|top|only|oldest|unemployment|rising|human|youth|winter|energy|farm|tax|budget|legislature|coast|weather|public|minimum)\\M`,
  "\\m(Augusta|Portland|Bangor|Lewiston|Biddeford|Rockland), Marine\\M", "\\mMarine (State Police|Department of Transportation|Turnpike|Legislature|Governor|Gov\\.)",
  "\\mContent (of the|and background|for)\\M", "\\mStage (Police|Senator|Rep\\.|lawmakers|troopers|Department|officials|University)", "\\mStore (warning|system|watch|surge|damage|impacts|brings|timing|total)", "\\mShore (of|was|summary|by quarter)\\M", "\\mTree (people|things|men|women|killed|injured|other|days|years)\\M", "\\mPlant (for|call|to)\\M", "\\mStates (of the|update)\\M", "\\mThere (are the|changes|measures|rules|who|charges)\\M",
];

export async function GET(req: NextRequest) {
  const key = req.headers.get("authorization")?.replace("Bearer ", "");
  if (!process.env.CRON_SECRET || key !== process.env.CRON_SECRET) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const p = req.nextUrl.searchParams;
  const days = Math.min(400, Math.max(1, Number(p.get("days")) || 30)), before = Math.max(0, Number(p.get("before")) || 0);
  const re = p.get("re") || DEFAULT.join("|");
  const { rows } = await pool.query(
    `SELECT s.slug AS site, a.slug, a.category, a.title, a.summary, a.title || ' ¶ ' || coalesce(a.summary, '') || ' ¶ ' || a.content AS t
       FROM articles a JOIN sites s ON s.id = a.site_id
      WHERE a.published_at > now() - ($1 || ' days')::interval AND a.published_at <= now() - ($2 || ' days')::interval
        AND a.source_url LIKE 'http%' AND a.category IN ('local-news','politics','business','sports','life')
        AND (a.title || ' ¶ ' || coalesce(a.summary, '') || ' ¶ ' || a.content) ~ $3
      ORDER BY a.published_at DESC LIMIT 600`,
    [String(days), String(before), re],
  );
  const js = new RegExp(re.replace(/\\m|\\M/g, "\\b"), "g");
  const found = rows.map((r) => ({ site: r.site, slug: r.slug, category: r.category, title: r.title, summary: r.summary, hits: Array.from((r.t as string).matchAll(js)).slice(0, 8).map((m) => r.t.slice(Math.max(0, m.index! - 45), m.index! + m[0].length + 45)) }));
  return NextResponse.json({ stories: found.length, found });
}
