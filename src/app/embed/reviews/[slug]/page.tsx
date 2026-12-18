import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { siteFromHeaders } from "@/lib/topic-page";
import { getBusiness, reviewsOf, ratingOf } from "@/lib/directory";
import { expressScore } from "@/lib/express-score";
import { mockupOf } from "@/config/design-cfg";

/**
 * Live reviews widget a business puts on its own website (inside an iframe): the rating, the
 * Express Score and the three latest reader reviews, with a link to the full page. Updates by itself.
 */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: true } };

export default async function ReviewsWidget({ params }: { params: { slug: string } }) {
  const site = siteFromHeaders();
  const b = await getBusiness(site.slug, params.slug);
  if (!b) notFound();
  const reviews = (await reviewsOf(b.id)).slice(0, 3);
  const m = mockupOf(site.slug);
  const ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  const r = ratingOf(b), score = expressScore(b).total;
  const page = `https://${site.domain}/directory/listing/${b.slug}?utm_source=widget`;
  return (
    <div style={{ fontFamily: "Arial, Helvetica, sans-serif", color: "#111", background: "#fff", border: `2px solid ${ink}`, borderRadius: 14, overflow: "hidden", maxWidth: 520 }}>
      <style dangerouslySetInnerHTML={{ __html: "body{margin:0;background:transparent} header,footer,nav,[class*=cookie]{display:none!important}" }} />
      <div style={{ background: ink, color: "#fff", padding: "12px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1.4, opacity: 0.85 }}>{b.claimed ? "✓ VERIFIED BY" : "REVIEWS ON"} {site.name.toUpperCase()}</div>
          <div style={{ fontFamily: "Georgia, serif", fontSize: 18, fontWeight: 700 }}>{b.name}</div>
        </div>
        <div style={{ textAlign: "center", background: acc, borderRadius: 10, padding: "6px 10px" }}><div style={{ fontSize: 20, fontWeight: 800, lineHeight: 1 }}>{score}</div><div style={{ fontSize: 9, fontWeight: 700, letterSpacing: 1 }}>SCORE</div></div>
      </div>
      <div style={{ padding: "12px 16px" }}>
        <div style={{ fontSize: 15 }}>{r ? <><b style={{ fontSize: 22 }}>{r.toFixed(1)}</b> <span style={{ color: "#f5b301" }}>{"★".repeat(Math.round(r))}</span><span style={{ color: "#d1d5db" }}>{"★".repeat(5 - Math.round(r))}</span> <span style={{ color: "#555" }}>{b.rating_count} review{b.rating_count === 1 ? "" : "s"}</span></> : <span style={{ color: "#555" }}>No reviews yet. Be the first!</span>}</div>
        {reviews.map((x) => (
          <div key={x.id} style={{ borderTop: "1px solid #eee", marginTop: 10, paddingTop: 10 }}>
            <div style={{ color: "#f5b301", fontSize: 14 }}>{"★".repeat(x.rating)}<span style={{ color: "#d1d5db" }}>{"★".repeat(5 - x.rating)}</span> <span style={{ color: "#555", fontSize: 12 }}>{x.name} · verified email</span></div>
            <div style={{ fontSize: 14, lineHeight: 1.45, marginTop: 4 }}>{x.body.length > 220 ? `${x.body.slice(0, 219)}…` : x.body}</div>
          </div>
        ))}
        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          <a href={`${page}#review`} target="_blank" rel="noopener" style={{ flex: 1, textAlign: "center", background: acc, color: "#fff", fontWeight: 800, fontSize: 13.5, padding: "9px 10px", borderRadius: 999, textDecoration: "none" }}>Write a review</a>
          <a href={page} target="_blank" rel="noopener" style={{ flex: 1, textAlign: "center", border: `1.5px solid ${ink}`, color: ink, fontWeight: 800, fontSize: 13.5, padding: "8px 10px", borderRadius: 999, textDecoration: "none" }}>All reviews ›</a>
        </div>
      </div>
    </div>
  );
}
