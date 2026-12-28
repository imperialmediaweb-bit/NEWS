import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { siteFromHeaders } from "@/lib/topic-page";
import { getBusiness, ratingOf } from "@/lib/directory";
import { catBySlug } from "@/lib/directory-categories";
import { expressScore } from "@/lib/express-score";
import PrintButton from "@/components/directory/PrintButton";
import { kitArtUrl } from "@/lib/kit-art";
import { mockupOf } from "@/config/design-cfg";

/**
 * Certificate of verification for an owner-confirmed business: printable (letter, landscape) and
 * savable as PDF from the browser. AI-made background (no text), our text on top, and a QR code
 * that opens the business's review form, so the certificate on the wall also brings reviews.
 */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Certificate of verification", robots: { index: false, follow: false } };


export default async function Certificate({ params }: { params: { slug: string } }) {
  const site = siteFromHeaders();
  const b = await getBusiness(site.slug, params.slug);
  if (!b || !b.claimed) notFound();
  const cat = catBySlug(b.category);
  const r = ratingOf(b), score = expressScore(b).total;
  const qr = await QRCode.toString(`https://${site.domain}/directory/listing/${b.slug}?utm_source=qr_certificate#review`, { type: "svg", margin: 0, color: { dark: mockupOf(site.slug)?.ink || "#0b2545", light: "#00000000" }, errorCorrectionLevel: "M" });
  const BG = (await kitArtUrl(site.slug, "certificate").catch(() => null)) || "/certificate-bg.jpg";
  const ink = mockupOf(site.slug)?.ink || "#1f2a44";
  const when = new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" });
  return (
    <main className="min-h-screen bg-[#e9e6df] py-6 print:bg-white print:py-0">
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link href="https://fonts.googleapis.com/css2?family=Pinyon+Script&display=swap" rel="stylesheet" />
      <style dangerouslySetInnerHTML={{ __html: `@page{size:11in 8.5in;margin:0}@media print{.no-print,[class*="cookie"],[id*="cookie"]{display:none!important}body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
.cert{width:11in;height:8.5in;max-width:100%;aspect-ratio:11/8.5;position:relative;margin:0 auto;background:#f8f3e6 url(${BG}) center/cover no-repeat;color:${ink};font-family:Georgia,'Times New Roman',serif;box-shadow:0 20px 60px -20px rgba(0,0,0,.4);overflow:hidden;container-type:inline-size}
@media print{.cert{box-shadow:none;width:11in;height:8.5in}}
.cert .in{position:absolute;inset:7.5% 14% 30%;display:flex;flex-direction:column;align-items:center;text-align:center}
.cert .gold{background:linear-gradient(180deg,#a37c1c 0%,#6b4b0b 45%,#9a7417 70%,#5d410a 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
.cert .t1{margin-top:1.2cqw;font-family:'Playfair Display',Georgia,serif;font-weight:900;font-size:4.6cqw;letter-spacing:.22em;line-height:1}
.cert .t2{margin-top:.5cqw;display:flex;align-items:center;gap:1.2cqw;font-family:Arial,Helvetica,sans-serif;font-weight:800;font-size:1.05cqw;letter-spacing:.42em;color:#8a6d1f}
.cert .t2:before,.cert .t2:after{content:"";width:6cqw;height:1px;background:linear-gradient(90deg,transparent,#b8892b,transparent)}
.cert .lead{margin-top:1.6cqw;font-family:'Pinyon Script',cursive;font-size:2.4cqw;color:#5b4a2e;line-height:1}
.cert .name{margin-top:.6cqw;font-family:'Playfair Display',Georgia,serif;font-weight:900;line-height:1.05;max-width:100%}
.cert .rule{margin:1cqw auto 0;display:flex;align-items:center;gap:.8cqw;color:#b8892b;font-size:1cqw}.cert .rule:before,.cert .rule:after{content:"";width:12cqw;height:1.5px;background:#b8892b}
.cert .what{margin-top:.8cqw;font-family:Arial,Helvetica,sans-serif;font-size:1.25cqw;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#5b4a2e}
.cert .body{margin-top:1cqw;max-width:80%;font-size:1.3cqw;line-height:1.45;font-style:italic}
.cert .facts{margin-top:1.6cqw;display:flex;align-items:stretch;font-family:Arial,Helvetica,sans-serif}
.cert .facts span{padding:0 2.4cqw;border-left:1.5px solid #c9a227;font-size:.85cqw;font-weight:800;letter-spacing:.2em;color:#8a6d1f}.cert .facts span:first-child{border-left:0}
.cert .facts b{display:block;margin-top:.3cqw;white-space:nowrap;font-family:'Playfair Display',Georgia,serif;font-size:1.9cqw;letter-spacing:0;color:${ink}}
.cert .sign{position:absolute;left:13%;bottom:12.5%;text-align:center;font-size:1.05cqw;color:${ink}}
.cert .sign .sig{font-family:'Pinyon Script',cursive;font-size:2.8cqw;line-height:1;color:${ink};transform:rotate(-4deg)}
.cert .sign .line{width:19cqw;border-top:1.5px solid #8a6d1f;margin:.3cqw auto .4cqw}
.cert .no{position:absolute;left:13%;bottom:8.5%;font-family:Arial,Helvetica,sans-serif;font-size:.8cqw;font-weight:700;letter-spacing:.18em;color:#8a6d1f}
.cert .qr{position:absolute;right:13%;bottom:9.5%;text-align:center;font-family:Arial,Helvetica,sans-serif;font-size:.78cqw;font-weight:800;letter-spacing:.08em;color:${ink}}
.cert .qr .code{width:9.5cqw;aspect-ratio:1;background:#fff;padding:.5cqw;border-radius:.5cqw;margin:0 auto .4cqw;box-shadow:0 0 0 2px #c9a227}
.cert .qr .code svg{width:100%;height:100%}
.cert .seal{position:absolute;left:50%;bottom:${/certificate-tpl|certificate-bg/.test(BG) ? 12.6 : 16}%;transform:translateX(-50%);width:11%;aspect-ratio:1;display:grid;place-items:center;text-align:center;font-family:'Playfair Display',Georgia,serif;line-height:1}
.cert .seal b{display:block;font-size:3.6cqw;font-weight:900;color:#fff7d6;text-shadow:0 2px 0 #5b3d06,0 0 12px rgba(0,0,0,.35)}.cert .seal span{display:block;margin-top:.3cqw;font-family:Arial,sans-serif;font-size:.7cqw;font-weight:800;letter-spacing:.14em;color:#fff7d6;text-shadow:0 1px 0 #5b3d06}` }} />
      <div className="no-print mx-auto mb-4 flex max-w-[11in] flex-wrap items-center justify-between gap-3 px-4">
        <a href={`/directory/listing/${b.slug}`} className="text-[14px] font-bold underline">‹ Back to {b.name}</a>
        <span className="text-[14px] text-gray-700">Print it, or choose “Save as PDF” in the print window.</span>
        <PrintButton />
      </div>
      <div className="cert">
        <div className="in">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/logos/${site.slug}.svg`} alt={site.name} style={{ height: "15%", width: "auto" }} />
          <div className="t1 gold">CERTIFICATE</div>
          <div className="t2">OF VERIFICATION · {site.state.toUpperCase()} BUSINESS GUIDE</div>
          <div className="lead">This certifies that</div>
          <div className="name gold" style={{ fontSize: `${b.name.length > 40 ? 2.6 : b.name.length > 28 ? 3.3 : 4.2}cqw` }}>{b.name}</div>
          <div className="rule">◆</div>
          <div className="what">{cat?.name || "Local business"} · {b.city}, {site.stateAbbr}</div>
          <div className="body">is a verified local business in the {site.name} Business Guide. The business confirmed the listing, and its details are kept current for {site.state} readers.</div>
          <div className="facts">
            <span>VERIFIED<b>{when}</b></span>
            <span>EXPRESS SCORE<b>{score} / 100</b></span>
            <span>{r ? "READER RATING" : "READER REVIEWS"}<b>{r ? `★ ${r.toFixed(1)} (${b.rating_count})` : "Welcome"}</b></span>
          </div>
        </div>
        <div className="seal"><div><b>{score}</b><span>EXPRESS SCORE</span></div></div>
        <div className="sign"><div className="sig">The Editors</div><div className="line" />Editorial Board, {site.name}</div>
        <div className="no">CERTIFICATE NO. {site.stateAbbr}-{new Date().getFullYear()}-{String(b.id).padStart(6, "0")}</div>
        <div className="qr"><div className="code" dangerouslySetInnerHTML={{ __html: qr }} />SCAN TO LEAVE A REVIEW<br /><span style={{ fontWeight: 400, letterSpacing: 0 }}>Verify at {site.domain}</span></div>
      </div>
    </main>
  );
}
