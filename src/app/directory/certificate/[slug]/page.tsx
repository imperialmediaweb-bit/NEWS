import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { siteFromHeaders } from "@/lib/topic-page";
import { getBusiness, ratingOf } from "@/lib/directory";
import { catBySlug } from "@/lib/directory-categories";
import { expressScore } from "@/lib/express-score";
import PrintButton from "@/components/directory/PrintButton";
import { kitArtUrl } from "@/lib/kit-art";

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
  const qr = await QRCode.toString(`https://${site.domain}/directory/listing/${b.slug}?utm_source=qr_certificate#review`, { type: "svg", margin: 0, color: { dark: "#0b2545", light: "#00000000" }, errorCorrectionLevel: "M" });
  const BG = (await kitArtUrl(site.slug, "certificate").catch(() => null)) || "/certificate-bg.jpg";
  const when = new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" });
  return (
    <main className="min-h-screen bg-[#e9e6df] py-6 print:bg-white print:py-0">
      <style dangerouslySetInnerHTML={{ __html: `@page{size:11in 8.5in;margin:0}@media print{.no-print,[class*="cookie"],[id*="cookie"]{display:none!important}body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
.cert{width:11in;height:8.5in;max-width:100%;aspect-ratio:11/8.5;position:relative;margin:0 auto;background:#f8f3e6 url(${BG}) center/cover no-repeat;color:#0b2545;font-family:Georgia,'Times New Roman',serif;box-shadow:0 20px 60px -20px rgba(0,0,0,.4);overflow:hidden}
@media print{.cert{box-shadow:none;width:11in;height:8.5in}}
.cert .in{position:absolute;inset:8% 13% 27%;display:flex;flex-direction:column;align-items:center;text-align:center}
.cert .paper{font-size:clamp(14px,2.3vw,30px);font-weight:700;letter-spacing:.02em}
.cert .kind{margin-top:1.2%;font-family:Arial,Helvetica,sans-serif;font-size:clamp(9px,1.25vw,15px);font-weight:700;letter-spacing:.32em;color:#8a6d1f}
.cert .lead{margin-top:3.5%;font-style:italic;font-size:clamp(10px,1.5vw,19px)}
.cert .name{margin-top:1.2%;font-size:clamp(22px,4.6vw,58px);font-weight:700;line-height:1.05}
.cert .what{margin-top:1.4%;font-family:Arial,Helvetica,sans-serif;font-size:clamp(9px,1.25vw,15px)}
.cert .body{margin-top:2.4%;max-width:78%;font-size:clamp(10px,1.4vw,17px);line-height:1.45}
.cert .facts{margin-top:2.6%;display:flex;gap:6%;font-family:Arial,Helvetica,sans-serif;font-size:clamp(9px,1.2vw,14px)}
.cert .facts b{display:block;white-space:nowrap;font-family:Georgia,serif;font-size:clamp(14px,2.2vw,28px)}
.cert .sign{position:absolute;left:14%;bottom:12%;text-align:center;font-size:clamp(9px,1.1vw,13px)}
.cert .sign .line{width:15vw;max-width:2.1in;border-top:1px solid #0b2545;margin-bottom:4px}
.cert .qr{position:absolute;right:13%;bottom:10%;text-align:center;font-family:Arial,Helvetica,sans-serif;font-size:clamp(8px,.95vw,11px);font-weight:700}
.cert .qr .code{width:min(11vw,1.3in);aspect-ratio:1;background:#fff;padding:6px;border-radius:6px;margin:0 auto 4px}
.cert .qr .code svg{width:100%;height:100%}
.cert .seal{position:absolute;left:50%;bottom:16.2%;transform:translateX(-50%);width:11%;aspect-ratio:1;display:grid;place-items:center;text-align:center;color:#5b3d06;font-family:Georgia,serif;line-height:1}
.cert .seal b{display:block;font-size:clamp(14px,2.6vw,34px)}.cert .seal span{font-family:Arial,sans-serif;font-size:clamp(6px,.75vw,9px);font-weight:700;letter-spacing:.12em}` }} />
      <div className="no-print mx-auto mb-4 flex max-w-[11in] flex-wrap items-center justify-between gap-3 px-4">
        <a href={`/directory/listing/${b.slug}`} className="text-[14px] font-bold underline">‹ Back to {b.name}</a>
        <span className="text-[14px] text-gray-700">Print it, or choose “Save as PDF” in the print window.</span>
        <PrintButton />
      </div>
      <div className="cert">
        <div className="in">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/logos/${site.slug}.svg`} alt={site.name} style={{ height: "17%", width: "auto" }} />
          <div className="kind">{site.state.toUpperCase()} BUSINESS GUIDE · CERTIFICATE OF VERIFICATION</div>
          <div className="lead">This certifies that</div>
          <div className="name">{b.name}</div>
          <div className="what">{cat?.name || "Local business"} · {b.city}, {site.state}</div>
          <div className="body">is a verified local business in the {site.name} Business Guide: its owner confirmed the listing, and its details are kept current for {site.state} readers.</div>
          <div className="facts">
            <span><b>{r ? `★ ${r.toFixed(1)}` : "New"}</b>{r ? `${b.rating_count} reader review${b.rating_count === 1 ? "" : "s"}` : "Reviews welcome"}</span>
            <span><b>{when}</b>Verified</span>
          </div>
        </div>
        <div className="seal"><div><b>{score}</b><span>EXPRESS SCORE</span></div></div>
        <div className="sign"><div className="line" />The Editors, {site.name}<br />{site.domain}</div>
        <div className="qr"><div className="code" dangerouslySetInnerHTML={{ __html: qr }} />SCAN TO LEAVE A REVIEW</div>
      </div>
    </main>
  );
}
