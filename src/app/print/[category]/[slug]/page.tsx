import type { Metadata } from "next";
import { notFound } from "next/navigation";
import pool from "@/lib/db";
import { siteFromHeaders } from "@/lib/topic-page";
import { getSiteId } from "@/lib/site-id";
import PrintButton from "@/components/directory/PrintButton";

/** A framed-print layout of one article: masthead, date, headline, text, a frame. The customer prints it or saves it as PDF. */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Print", robots: { index: false, follow: false } };

export default async function PrintArticle({ params }: { params: { category: string; slug: string } }) {
  const site = siteFromHeaders();
  const siteId = await getSiteId(site.slug);
  const { rows } = await pool.query(`SELECT title, content, published_at, featured_image FROM articles WHERE site_id = $1 AND slug = $2 LIMIT 1`, [siteId, params.slug]);
  const a = rows[0];
  if (!a) notFound();
  // only for content a customer paid for (obituaries, Spotlight, sponsored stories)
  const { rows: paid } = await pool.query(`SELECT 1 FROM paid_orders WHERE article_slug = $1 LIMIT 1`, [`${params.category}/${params.slug}`]).catch(() => ({ rows: [] }));
  if (!paid.length) notFound();
  const paras = String(a.content || "").replace(/<(script|style|aside|section)[\s\S]*?<\/\1>/gi, "").split(/<\/p>/i)
    .map((p) => p.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim())
    .filter((p) => p.length > 40).slice(0, 8);
  const date = new Date(a.published_at || Date.now()).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  return (
    <main style={{ background: "#e9e6df", minHeight: "100vh", padding: "24px 12px", fontFamily: "Georgia, 'Times New Roman', serif", color: "#111" }}>
      <style>{`@page{size:letter portrait;margin:0}@media print{.noprint{display:none}main{background:#fff!important;padding:0!important}}`}</style>
      <div className="noprint" style={{ maxWidth: 820, margin: "0 auto 12px", display: "flex", justifyContent: "space-between", alignItems: "center", fontFamily: "system-ui" }}>
        <span style={{ fontSize: 14, color: "#555" }}>Print it, or choose &ldquo;Save as PDF&rdquo;, then frame it.</span><PrintButton />
      </div>
      <article style={{ maxWidth: 820, margin: "0 auto", background: "#fffdf7", border: "12px double #222", padding: "40px 48px" }}>
        <header style={{ textAlign: "center", borderBottom: "3px double #222", paddingBottom: 14 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/logos/${site.slug}.svg`} alt={site.name} style={{ height: 70, margin: "0 auto", display: "block" }} />
          <p style={{ margin: "10px 0 0", fontSize: 13, letterSpacing: ".18em", textTransform: "uppercase", fontFamily: "system-ui" }}>{date} · {site.domain}</p>
        </header>
        <h1 style={{ fontSize: 34, lineHeight: 1.15, margin: "22px 0 14px", textAlign: "center" }}>{a.title}</h1>
        {a.featured_image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={a.featured_image} alt="" style={{ width: "100%", maxHeight: 320, objectFit: "cover", margin: "4px 0 16px" }} />
        )}
        <div style={{ columnCount: 2, columnGap: 28, fontSize: 14.5, lineHeight: 1.55, textAlign: "justify" }}>
          {paras.map((p, i) => <p key={i} style={{ margin: "0 0 10px" }}>{p}</p>)}
        </div>
        <p style={{ marginTop: 18, borderTop: "1px solid #999", paddingTop: 8, fontSize: 12, textAlign: "center", fontFamily: "system-ui", color: "#444" }}>As published on {site.name} · https://{site.domain}/{params.category}/{params.slug}</p>
      </article>
    </main>
  );
}
