import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";

/**
 * Visits and sales that came from AI assistants (ChatGPT, Perplexity, Gemini,
 * Copilot, Claude...): GET ?days=7 (admin key). Visits from page_views
 * (referrer host, or "utm:<source>" when the browser sent no referrer), sales
 * from paid_orders.source_info.
 */
export const dynamic = "force-dynamic";
const AI = "(chatgpt|openai|perplexity|gemini|bard|copilot|bing\\.com/chat|claude|anthropic|you\\.com|phind|meta\\.ai|grok)";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const key = q.get("key") || req.headers.get("authorization")?.replace("Bearer ", "");
  if (!process.env.CRON_SECRET || key !== process.env.CRON_SECRET) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const days = Math.min(90, Math.max(1, parseInt(q.get("days") || "7", 10) || 7));

  const visits = await pool.query(
    `SELECT s.slug AS site, v.path, COALESCE(substring(v.referrer from '${AI}'), 'ai') AS source, COUNT(*)::int AS n
       FROM page_views v LEFT JOIN sites s ON s.id = v.site_id
      WHERE v.created_at > now() - ($1 || ' days')::interval AND v.is_bot = false AND v.referrer ~* '${AI}'
      GROUP BY 1, 2, 3 ORDER BY n DESC LIMIT 200`, [String(days)]).catch(() => ({ rows: [] as Record<string, unknown>[] }));

  const sales = await pool.query(
    `SELECT site_slug AS site, product, cents, COALESCE(paid_at, created_at) AS at, source_info
       FROM paid_orders
      WHERE status <> 'awaiting_payment' AND COALESCE(paid_at, created_at) > now() - ($1 || ' days')::interval
        AND source_info ~* '${AI}'
      ORDER BY at DESC`, [String(days)]).catch(() => ({ rows: [] as Record<string, unknown>[] }));

  // city guide pages, by where the reader came from
  const guide = await pool.query(
    `SELECT s.slug AS site, split_part(split_part(v.path, '?', 1), '#', 1) AS page,
            COUNT(*) FILTER (WHERE v.referrer ~* '${AI}')::int AS ai,
            COUNT(*) FILTER (WHERE v.referrer ~* 'google\\.' AND v.referrer !~* '${AI}')::int AS google,
            COUNT(*) FILTER (WHERE v.referrer ~* '(bing|duckduckgo|yahoo)\\.' AND v.referrer !~* '${AI}')::int AS other_search,
            COUNT(*)::int AS total
       FROM page_views v LEFT JOIN sites s ON s.id = v.site_id
      WHERE v.created_at > now() - ($1 || ' days')::interval AND v.is_bot = false AND v.path LIKE '/guide/%'
      GROUP BY 1, 2 ORDER BY total DESC LIMIT 100`, [String(days)]).catch(() => ({ rows: [] as Record<string, unknown>[] }));

  const bySource: Record<string, number> = {};
  for (const r of visits.rows as { source: string; n: number }[]) bySource[r.source.toLowerCase()] = (bySource[r.source.toLowerCase()] || 0) + r.n;
  const revenue = (sales.rows as { cents: number }[]).reduce((a, r) => a + r.cents, 0);
  return NextResponse.json({
    days,
    visits: Object.values(bySource).reduce((a, b) => a + b, 0),
    bySource,
    sales: sales.rows.length,
    revenue_usd: revenue / 100,
    orders: sales.rows,
    cityGuides: guide.rows,
    topPages: visits.rows.slice(0, 40),
  });
}
