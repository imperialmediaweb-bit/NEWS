import type { Metadata } from "next";
import { notFound } from "next/navigation";
import pool from "@/lib/db";
import { siteFromHeaders } from "@/lib/topic-page";
import { getSiteId } from "@/lib/site-id";
import PrintButton from "@/components/directory/PrintButton";

/** Certificate of Publication for a paid release, story or obituary: who, what, where, when. Printable like a diploma. */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Certificate of Publication", robots: { index: false, follow: false } };

export default async function Certificate({ params }: { params: { category: string; slug: string } }) {
  const site = siteFromHeaders();
  const siteId = await getSiteId(site.slug);
  const { rows } = await pool.query(`SELECT title, published_at FROM articles WHERE site_id = $1 AND slug = $2 LIMIT 1`, [siteId, params.slug]);
  const a = rows[0];
  if (!a) notFound();
  const { rows: o } = await pool.query(`SELECT business, name, product FROM paid_orders WHERE article_slug = $1 LIMIT 1`, [`${params.category}/${params.slug}`]).catch(() => ({ rows: [] }));
  const who = o[0]?.business || o[0]?.name || "";
  const kind = o[0]?.product === "obituary" ? "obituary" : o[0]?.product === "press_release" ? "press release" : "article";
  const date = new Date(a.published_at || Date.now()).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  const url = `https://${site.domain}/${params.category}/${params.slug}`;
  return (
    <main style={{ background: "#e9e6df", minHeight: "100vh", padding: "24px 12px", fontFamily: "Georgia, 'Times New Roman', serif", color: "#14213d" }}>
      <style>{`@page{size:letter landscape;margin:0}@media print{.noprint{display:none}main{background:#fff!important;padding:0!important}}`}</style>
      <div className="noprint" style={{ maxWidth: 980, margin: "0 auto 12px", textAlign: "right" }}><PrintButton /></div>
      <div style={{ maxWidth: 980, margin: "0 auto", background: "#fffdf7", border: "14px double #14213d", padding: "44px 60px", textAlign: "center" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/logos/${site.slug}.svg`} alt={site.name} style={{ height: 64, margin: "0 auto 6px", display: "block" }} />
        <p style={{ letterSpacing: ".3em", fontSize: 13, fontWeight: 700, textTransform: "uppercase", margin: 0 }}>{site.state} · {site.domain}</p>
        <h1 style={{ fontSize: 44, margin: "22px 0 4px" }}>Certificate of Publication</h1>
        <p style={{ fontSize: 16, margin: "18px 0 6px", fontFamily: "system-ui", color: "#555" }}>This certifies that the {kind}</p>
        <h2 style={{ fontSize: 26, lineHeight: 1.25, margin: "6px auto 10px", maxWidth: 780 }}>&ldquo;{a.title}&rdquo;</h2>
        {who && <p style={{ fontSize: 18, margin: "8px 0" }}>submitted by <b>{who}</b></p>}
        <p style={{ fontSize: 18, margin: "8px 0" }}>was published on <b>{site.name}</b> on <b>{date}</b></p>
        <p style={{ fontSize: 13.5, margin: "14px 0 0", fontFamily: "system-ui", color: "#555", wordBreak: "break-all" }}>{url}</p>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: 44, fontFamily: "system-ui", fontSize: 13, color: "#555" }}>
          <span style={{ borderTop: "2px solid #14213d", paddingTop: 6, minWidth: 230 }}>{site.name} newsroom</span>
          <span style={{ fontSize: 46 }} aria-hidden>🏛️</span>
          <span style={{ borderTop: "2px solid #14213d", paddingTop: 6, minWidth: 230 }}>Issued {new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</span>
        </div>
      </div>
    </main>
  );
}
