import type { Metadata } from "next";
import { notFound } from "next/navigation";
import pool from "@/lib/db";
import { siteFromHeaders } from "@/lib/topic-page";
import { getSiteId } from "@/lib/site-id";
import PrintButton from "@/components/directory/PrintButton";
import QRCode from "qrcode";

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
  // only for content a customer paid for; newsroom stories get no certificate
  if (!o[0]) notFound();
  const who = o[0]?.business || o[0]?.name || "";
  const kind = o[0]?.product === "obituary" ? "obituary" : o[0]?.product === "press_release" ? "press release" : "article";
  const date = new Date(a.published_at || Date.now()).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  // a QR code to the article instead of a printed link: scan it from the framed copy
  const qr = await QRCode.toString(`https://${site.domain}/${params.category}/${params.slug}`, { type: "svg", margin: 0, color: { dark: "#14213d", light: "#00000000" }, errorCorrectionLevel: "M" });
  const seal = (
    <svg viewBox="0 0 200 200" width="150" height="150" aria-hidden style={{ display: "block" }}>
      <defs>
        <radialGradient id="g" cx="40%" cy="35%" r="70%"><stop offset="0" stopColor="#fbe7a1" /><stop offset=".55" stopColor="#d4a53c" /><stop offset="1" stopColor="#8a6414" /></radialGradient>
        <path id="c" d="M100,100 m-64,0 a64,64 0 1,1 128,0 a64,64 0 1,1 -128,0" />
      </defs>
      {Array.from({ length: 36 }).map((_, i) => <path key={i} d="M100 4 L106 22 L94 22 Z" fill="#b8892a" transform={`rotate(${i * 10} 100 100)`} />)}
      <circle cx="100" cy="100" r="80" fill="url(#g)" stroke="#8a6414" strokeWidth="3" />
      <circle cx="100" cy="100" r="68" fill="none" stroke="#fff6d6" strokeWidth="1.5" strokeDasharray="2 3" />
      <text fontSize="13" fontWeight="bold" letterSpacing="3" fill="#5c420c" fontFamily="Georgia, serif"><textPath href="#c" startOffset="50%" textAnchor="middle">OFFICIAL PUBLICATION · {site.stateAbbr} ·</textPath></text>
      <text x="100" y="96" textAnchor="middle" fontSize="15" fontWeight="bold" fill="#3d2c07" fontFamily="Georgia, serif">{site.name.split(" ")[0].toUpperCase()}</text>
      <text x="100" y="116" textAnchor="middle" fontSize="12" fill="#3d2c07" fontFamily="Georgia, serif" letterSpacing="2">EXPRESS</text>
      <text x="100" y="138" textAnchor="middle" fontSize="11" fill="#3d2c07" fontFamily="Georgia, serif">{new Date(a.published_at || Date.now()).getFullYear()}</text>
    </svg>
  );
  const corner = (r: number) => (
    <svg viewBox="0 0 60 60" width="60" height="60" aria-hidden style={{ position: "absolute", transform: `rotate(${r}deg)`, ...(r === 0 ? { top: 14, left: 14 } : r === 90 ? { top: 14, right: 14 } : r === 180 ? { bottom: 14, right: 14 } : { bottom: 14, left: 14 }) }}>
      <path d="M4 56 L4 4 L56 4" fill="none" stroke="#b8892a" strokeWidth="2.5" /><path d="M12 48 L12 12 L48 12" fill="none" stroke="#14213d" strokeWidth="1" /><circle cx="4" cy="4" r="4" fill="#b8892a" />
    </svg>
  );
  return (
    <main style={{ background: "#d9d4c7", minHeight: "100vh", padding: "24px 12px", fontFamily: "'Cormorant Garamond', Georgia, serif", color: "#14213d" }}>
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Great+Vibes&family=Cinzel:wght@600;800&family=Cormorant+Garamond:ital,wght@0,500;0,700;1,500&display=swap" />
      <style>{`@page{size:letter landscape;margin:0}@media print{.noprint{display:none}main{background:#fff!important;padding:0!important}}`}</style>
      <div className="noprint" style={{ maxWidth: 1000, margin: "0 auto 12px", display: "flex", justifyContent: "space-between", alignItems: "center", fontFamily: "system-ui" }}>
        <span style={{ fontSize: 14, color: "#444" }}>Print it in landscape, or choose &ldquo;Save as PDF&rdquo;.</span><PrintButton />
      </div>
      <div style={{ position: "relative", maxWidth: 1000, margin: "0 auto", padding: 14, background: "linear-gradient(135deg,#b8892a,#f3d98b 30%,#b8892a 50%,#f3d98b 70%,#8a6414)", boxShadow: "0 30px 60px -25px rgba(0,0,0,.5)" }}>
        <div style={{ position: "relative", background: "radial-gradient(ellipse at center, #fffdf5 0%, #fbf3dc 70%, #f1e3bb 100%)", padding: "54px 72px 46px", textAlign: "center", outline: "2px solid #14213d", outlineOffset: -10 }}>
          {corner(0)}{corner(90)}{corner(180)}{corner(270)}
          <div aria-hidden style={{ position: "absolute", inset: 0, opacity: 0.05, backgroundImage: "repeating-radial-gradient(circle at 50% 50%, #14213d 0 1px, transparent 1px 9px)" }} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/logos/${site.slug}.svg`} alt={site.name} style={{ position: "relative", height: 58, margin: "0 auto 4px", display: "block" }} />
          <p style={{ position: "relative", letterSpacing: ".35em", fontSize: 12, fontWeight: 700, textTransform: "uppercase", margin: 0, color: "#8a6414" }}>{site.state} · {site.domain}</p>
          <h1 style={{ position: "relative", fontFamily: "Cinzel, Georgia, serif", fontSize: 46, fontWeight: 800, letterSpacing: ".06em", margin: "20px 0 0" }}>Certificate of Publication</h1>
          <div aria-hidden style={{ position: "relative", margin: "12px auto 0", display: "flex", alignItems: "center", justifyContent: "center", gap: 10, color: "#b8892a" }}><span style={{ width: 120, height: 1.5, background: "linear-gradient(90deg,transparent,#b8892a)" }} />❦<span style={{ width: 120, height: 1.5, background: "linear-gradient(90deg,#b8892a,transparent)" }} /></div>
          <p style={{ position: "relative", fontSize: 17, margin: "22px 0 6px", fontStyle: "italic", color: "#444" }}>This is to certify that the {kind}</p>
          <h2 style={{ position: "relative", fontSize: 32, fontWeight: 700, lineHeight: 1.2, margin: "6px auto 10px", maxWidth: 800 }}>&ldquo;{a.title}&rdquo;</h2>
          {who && <p style={{ position: "relative", fontSize: 18, margin: "10px 0 2px", fontStyle: "italic", color: "#444" }}>submitted by</p>}
          {who && <p style={{ position: "relative", fontFamily: "'Great Vibes', cursive", fontSize: 46, lineHeight: 1.1, margin: "0 0 6px", color: "#14213d" }}>{who}</p>}
          <p style={{ position: "relative", fontSize: 18, margin: "8px 0" }}>was published in <b>{site.name}</b> on <b>{date}</b></p>
          <div style={{ position: "relative", display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "end", gap: 20, marginTop: 30 }}>
            <div style={{ textAlign: "center" }}><p style={{ fontFamily: "'Great Vibes', cursive", fontSize: 30, margin: 0 }}>{site.name}</p><p style={{ borderTop: "1.5px solid #14213d", margin: "2px 20px 0", paddingTop: 6, fontSize: 12, fontFamily: "system-ui", letterSpacing: ".12em", textTransform: "uppercase" }}>The newsroom</p></div>
            {seal}
            <div style={{ textAlign: "center" }}>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
                <span style={{ width: 70, height: 70, padding: 5, background: "#fff", border: "1.5px solid #b8892a", display: "inline-block" }} dangerouslySetInnerHTML={{ __html: qr.replace("<svg", '<svg width="58" height="58"') }} />
                <span style={{ fontSize: 11, fontFamily: "system-ui", color: "#555", textAlign: "left", lineHeight: 1.3 }}>Scan to read<br />the original</span>
              </div>
              <p style={{ fontSize: 20, margin: 0 }}>{date}</p><p style={{ borderTop: "1.5px solid #14213d", margin: "6px 20px 0", paddingTop: 6, fontSize: 12, fontFamily: "system-ui", letterSpacing: ".12em", textTransform: "uppercase" }}>Date of publication</p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
