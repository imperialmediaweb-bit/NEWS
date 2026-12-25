import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { siteFromHeaders } from "@/lib/topic-page";
import { getBusiness } from "@/lib/directory";
import { catBySlug } from "@/lib/directory-categories";
import { PRODUCTS } from "@/lib/paid";
import { plaqueTier, plaquePaid, TIER_LABEL } from "@/lib/plaque";
import { RC_YEAR, rcDate, RC_RESULTS, rcPath } from "@/lib/readers-choice";
import PrintButton from "@/components/directory/PrintButton";
import BuyPlaque from "@/components/directory/BuyPlaque";

/**
 * Readers' Choice award plaque. The plaque itself is AI-made art (walnut, gold plate, laurel; no text);
 * our exact text is "engraved" on top. Anyone sees a watermarked preview; once bought it prints clean
 * (letter, portrait) and the digital badge's embed code appears. The honour shown is only the true one.
 */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Readers' Choice award plaque", robots: { index: false, follow: false } };

const usd = (c: number) => `$${(c / 100).toFixed(0)}`;

export default async function Plaque({ params, searchParams }: { params: { slug: string }; searchParams: { paid?: string } }) {
  const site = siteFromHeaders();
  const b = await getBusiness(site.slug, params.slug);
  if (!b) notFound();
  const tier = await plaqueTier(site.slug, b);
  if (!tier) notFound();
  const paid = await plaquePaid(b.id);
  const cat = catBySlug(b.category);
  const field = cat ? cat.one.replace(/^./, (c) => c.toUpperCase()) : "";
  const nameSize = b.name.length > 34 ? 5.2 : b.name.length > 24 ? 6.4 : b.name.length > 16 ? 7.6 : 8.8;
  const badge = `https://${site.domain}/api/directory/plaque-badge?b=${b.slug}`;
  const embed = `<a href="https://${site.domain}${rcPath(b.city_slug, b.category)}" target="_blank" rel="noopener"><img src="${badge}" alt="${site.name} Readers' Choice ${RC_YEAR} ${TIER_LABEL[tier]}" width="180" height="180"></a>`;
  return (
    <main className="min-h-screen bg-[#141110] py-8 text-white print:bg-white print:py-0">
      <style dangerouslySetInnerHTML={{ __html: `@page{size:letter;margin:.25in}
@media print{.no-print,[class*="cookie"],[id*="cookie"]{display:none!important}body{-webkit-print-color-adjust:exact;print-color-adjust:exact;background:#fff}.plq{width:6.95in!important;margin:0 auto;box-shadow:none!important}${paid.print ? "" : ".plq{display:none!important}"}}
.plq{position:relative;width:min(640px,92vw);aspect-ratio:2/3;container-type:inline-size;background:url(/plaque/readers-choice.jpg) center/cover no-repeat;box-shadow:0 30px 80px rgba(0,0,0,.6);border-radius:4px;overflow:hidden}
.plq .eng{position:absolute;left:16%;right:16%;text-align:center;font-family:'Playfair Display',Georgia,serif;color:#3a2808;text-shadow:0 .12cqw 0 rgba(255,244,205,.75),0 -.08cqw 0 rgba(60,35,0,.35)}
.plq .sc{letter-spacing:.32em;text-transform:uppercase;font-weight:700}
.plq .rule{height:.25cqw;margin:0 auto;background:linear-gradient(90deg,transparent,#6b4d14,transparent);box-shadow:0 .12cqw 0 rgba(255,244,205,.6)}
.plq .wm{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none}
.plq .wm span{transform:rotate(-32deg);font:900 15cqw/1 Georgia,serif;letter-spacing:.08em;color:rgba(255,255,255,.28);text-shadow:0 0 2cqw rgba(0,0,0,.35);border:1cqw solid rgba(255,255,255,.25);padding:1cqw 4cqw}` }} />
      <div className="no-print mx-auto mb-6 max-w-5xl px-4">
        <a href={`/directory/listing/${b.slug}`} className="text-[14px] text-white/60 hover:text-white">‹ Back to {b.name}</a>
      </div>
      <div className="mx-auto grid max-w-5xl items-start gap-10 px-4 lg:grid-cols-[1fr_340px] print:block print:px-0">
        <div className="flex justify-center">
          <div className="plq">
            <div className="eng sc" style={{ top: "31.2%", fontSize: "2.5cqw", color: "#4a3410" }}>{site.name}</div>
            <div className="eng" style={{ top: "35%", left: "10%", right: "10%", fontSize: "6.6cqw", fontWeight: 900, letterSpacing: ".03em", lineHeight: 1, whiteSpace: "nowrap" }}>READERS&rsquo; CHOICE</div>
            <div className="eng sc" style={{ top: "41.4%", left: "10%", right: "10%", fontSize: "2.9cqw", fontWeight: 900, letterSpacing: ".2em", whiteSpace: "nowrap" }}>{RC_YEAR} · {TIER_LABEL[tier]}</div>
            <div className="eng" style={{ top: "47%" }}><div className="rule" style={{ width: "46%" }} /></div>
            <div className="eng" style={{ top: "50%", height: "13%", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div style={{ fontSize: `${nameSize}cqw`, fontWeight: 900, fontStyle: "italic", lineHeight: 1.05 }}>{b.name}</div>
            </div>
            <div className="eng" style={{ top: "64.5%" }}><div className="rule" style={{ width: "30%" }} /></div>
            <div className="eng" style={{ top: "66.6%", fontSize: "3.5cqw", fontWeight: 700 }}>{field}</div>
            <div className="eng sc" style={{ top: "70.6%", fontSize: "2.4cqw" }}>{b.city}, {site.state}</div>
            <div className="eng sc" style={{ top: "77.4%", left: "33%", right: "33%", fontSize: "2.1cqw", fontWeight: 900 }}>Voted by readers</div>
            {!paid.print && <div className="wm"><span>PREVIEW</span></div>}
          </div>
        </div>
        <aside className="no-print rounded-2xl bg-gradient-to-b from-[#2a2118] to-[#1a1511] p-6 ring-1 ring-amber-200/15">
          <p className="text-[12px] font-black uppercase tracking-[.25em] text-amber-300">🏆 Readers&rsquo; Choice {RC_YEAR}</p>
          <h1 className="pf-display mt-2 text-[28px] font-black leading-tight">{b.name} is {tier === "nominee" ? "an Official Nominee" : `the ${TIER_LABEL[tier]}`}</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-white/75">
            {tier === "nominee"
              ? <>Your business is in the {site.name} Readers&rsquo; Choice {RC_YEAR} contest for {cat?.name || "your field"} in {b.city}. Winners are announced {rcDate(RC_RESULTS)}.</>
              : <>Chosen by confirmed reader votes in the {site.name} Readers&rsquo; Choice {RC_YEAR} contest.</>}
          </p>
          {searchParams.paid === "1" && !paid.print && !paid.badge && <p className="mt-4 rounded-xl bg-amber-300/15 p-3 text-[14px] text-amber-100">Payment received, thank you! Your plaque unlocks in a few seconds. Refresh this page.</p>}
          {paid.print ? (
            <div className="mt-5">
              {searchParams.paid === "1" && <p className="mb-3 rounded-xl bg-emerald-400/15 p-3 text-[14px] text-emerald-100">Thank you! Your plaque is ready.</p>}
              <PrintButton label="Print the plaque / save as PDF" className="w-full rounded-xl px-5 py-3.5 text-[16px] font-black text-[#2a1d05]" style={{ background: "linear-gradient(180deg,#f7dc8b,#d4a63a 55%,#b8861f)" }} />
              <a href={`/api/directory/plaque-image?b=${b.slug}`} download={`${b.slug}-readers-choice.png`} className="mt-3 block w-full rounded-xl border border-amber-300/60 px-5 py-3 text-center text-[15px] font-bold text-amber-200">Download image for Facebook &amp; Instagram</a>
              <p className="mt-2 text-[13px] text-white/60">Letter size, portrait. Print on glossy photo paper and put it in an 8.5×11 frame, or take the PDF to any print shop.</p>
            </div>
          ) : (
            <div className="mt-5"><BuyPlaque slug={b.slug} print={usd(PRODUCTS.plaque_print.cents)} badge={usd(PRODUCTS.plaque_badge.cents)} /></div>
          )}
          <div className="mt-6 border-t border-white/10 pt-5">
            <p className="text-[13px] font-black uppercase tracking-widest text-white/60">Digital badge</p>
            <div className="mt-3 flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/directory/plaque-badge?b=${b.slug}`} alt="" width={110} height={110} className="rounded-full" />
              <p className="text-[13.5px] text-white/70">{paid.badge ? "Copy the code below into your website. It links to your contest page." : "For your website, Facebook and Google profile. Included with the plaque."}</p>
            </div>
            {paid.badge && <textarea readOnly value={embed} rows={4} data-novoice className="mt-3 w-full rounded-lg bg-black/40 p-3 font-mono text-[11.5px] text-white/80" />}
            {paid.badge && <a href={badge} download className="mt-2 inline-block text-[13.5px] font-bold text-amber-300 underline">Download the badge image</a>}
          </div>
        </aside>
      </div>
    </main>
  );
}
