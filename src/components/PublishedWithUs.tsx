import { sized } from "@/lib/pic-size";
import pool from "@/lib/db";

type Ex = { title: string; slug: string; category: string; domain: string; state: string; image: string | null; business: string | null; at: string };

/**
 * "Published with us": real paid releases and sponsored stories already live on
 * the network, newest first, so a buyer sees exactly what they get. Optional
 * pattern narrows it to a field (law firms...). Renders nothing if none match.
 */
export default async function PublishedWithUs({ title = "Published with us", pattern, limit = 6 }: { title?: string; pattern?: string; limit?: number }) {
  const { rows } = await pool.query<Ex>(
    `SELECT a.title, a.slug, a.category, s.domain, s.state, NULLIF(a.featured_image, '') AS image, a.published_at AS at,
            (SELECT COALESCE(o.business, o.name) FROM paid_orders o WHERE o.article_slug = a.slug AND o.site_slug = s.slug LIMIT 1) AS business
       FROM articles a JOIN sites s ON s.id = a.site_id
      WHERE a.category IN ('sponsored', 'press-release') AND a.published_at > now() - interval '365 days'
        AND ($1::text IS NULL OR a.title ~* $1 OR a.content ~* $1)
      ORDER BY a.published_at DESC LIMIT $2`, [pattern || null, limit]).catch(() => ({ rows: [] as Ex[] }));
  if (!rows.length) return null;
  return (
    <section className="mt-10">
      <h2 className="text-[24px] font-black">{title}</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((x) => (
          <a key={x.domain + x.slug} href={`https://${x.domain}/${x.category}/${x.slug}`} className="block overflow-hidden rounded-2xl bg-white ring-1 ring-black/10 hover:ring-black/30">
            {x.image && <img src={sized(x.image, 600)} alt="" loading="lazy" className="aspect-[16/9] w-full object-cover" />}
            <span className="block p-4">
              <span className="text-[12px] font-black uppercase tracking-[.14em] text-gray-500">{x.category === "press-release" ? "Press release" : "Sponsored"} · {x.state}</span>
              <b className="mt-1 block font-serif text-[17px] leading-snug">{x.title}</b>
              {x.business && <span className="mt-1 block text-[14px] text-gray-600">{x.business}</span>}
            </span>
          </a>
        ))}
      </div>
    </section>
  );
}
