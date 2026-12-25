import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import pool from "@/lib/db";
import { siteFromHeaders } from "@/lib/topic-page";
import { dirSchema } from "@/lib/directory";
import { mockupOf } from "@/config/design-cfg";
import PrintButton from "@/components/directory/PrintButton";

/** Printable coupon for a live (paid) deal: 1 large or 4 per letter page, with a QR to the listing. */
export const dynamic = "force-dynamic";
async function loadDeal(id: number, siteSlug: string) {
  if (!Number.isInteger(id) || id <= 0) return undefined;
  await dirSchema();
  const { rows } = await pool.query(`SELECT d.id, d.title, d.details, d.code, d.expires_at, b.name AS biz_name, b.slug AS biz_slug, b.address, b.city, b.city_slug, b.phone, b.logo_url, b.photo_url, b.website, d.created_at
    FROM business_deals d JOIN businesses b ON b.id = d.business_id
    WHERE d.id = $1 AND d.site_slug = $2 AND d.status = 'live' AND d.expires_at >= current_date AND b.status = 'active'`, [id, siteSlug]);
  return rows[0] as Row | undefined;
}
export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const site = siteFromHeaders();
  const d = await loadDeal(Number(params.id), site.slug).catch(() => undefined);
  if (!d) return { title: "Coupon", robots: { index: false, follow: true } };
  return {
    title: `${d.biz_name} Coupon: ${d.title}${d.code ? ` (code ${d.code})` : ""}`,
    description: `${d.title} at ${d.biz_name}, ${d.city}. ${d.details ? d.details.slice(0, 110) + " " : ""}Valid until ${new Date(d.expires_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}. Printable coupon.`,
    alternates: { canonical: `https://${site.domain}/directory/coupon/${d.id}` },
    openGraph: { images: [{ url: `https://${site.domain}/api/directory/coupon-image?id=${d.id}`, width: 1200, height: 630 }] },
  };
}

type Row = { id: number; title: string; details: string | null; code: string | null; expires_at: string; biz_name: string; biz_slug: string; address: string | null; city: string; city_slug: string; phone: string | null; logo_url: string | null; photo_url: string | null; website: string | null; created_at: string };

export default async function Coupon({ params, searchParams }: { params: { id: string }; searchParams: { n?: string } }) {
  const site = siteFromHeaders();
  const d = await loadDeal(Number(params.id), site.slug);
  if (!d) notFound();
  const m = mockupOf(site.slug);
  const ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  const url = `https://${site.domain}/directory/listing/${d.biz_slug}`;
  const qr = await QRCode.toDataURL(url, { margin: 0, width: 260, color: { dark: "#111111", light: "#ffffff" } });
  const until = new Date(d.expires_at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  const from = new Date(d.created_at).toLocaleDateString("en-US", { month: "long", day: "numeric" });
  const web = (d.website || "").replace(/^https?:\/\/(www\.)?/i, "").replace(/\/.*$/, "");
  const four = searchParams.n === "4";
  const express = !!d.code && /EXPRESS/i.test(d.code);
  const ini = d.biz_name.replace(/[^A-Za-z0-9 ]/g, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "★";
  const logo = (sz: string, txt: string) => d.logo_url
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={d.logo_url} alt="" className={`${sz} shrink-0 rounded-2xl bg-white object-contain p-1.5 ring-1 ring-black/10`} />
    : <span className={`${sz} ${txt} pf-display grid shrink-0 place-items-center rounded-2xl font-black text-white`} style={{ background: `linear-gradient(145deg, ${acc}, ${ink})` }}>{ini}</span>;

  const card = (small: boolean) => (
    <div className="coupon relative overflow-hidden rounded-3xl border-[3px] border-dashed bg-white" style={{ borderColor: acc, printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}>
      <div className={`flex items-center justify-between gap-3 text-white ${small ? "px-4 py-2" : "px-8 py-3"}`} style={{ background: `linear-gradient(90deg, ${ink}, ${acc})` }}>
        <span className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/logos/white/${site.slug}.svg`} alt={site.name} className={small ? "h-[20px] w-auto" : "h-[28px] w-auto"} />
          <span className={`font-bold uppercase tracking-[.16em] text-white/80 ${small ? "text-[8px]" : "text-[10px]"}`}>Business Directory</span>
        </span>
        <span className={`rounded-full bg-white px-2.5 py-0.5 font-black uppercase tracking-wider ${small ? "text-[9px]" : "text-[11px]"}`} style={{ color: acc }}>{express ? "Express coupon" : "Coupon"}</span>
      </div>
      <div className={small ? "p-4" : "p-8"} style={{ background: `radial-gradient(600px 220px at 100% 0%, ${acc}14, transparent 70%)` }}>
        <div className={`flex items-start ${small ? "gap-3" : "gap-5"}`}>
          {logo(small ? "h-[52px] w-[52px]" : "h-[96px] w-[96px]", small ? "text-[20px]" : "text-[38px]")}
          <div className="min-w-0 flex-1">
            <p className={`pf-display font-black leading-[1.05] text-gray-950 ${small ? "text-[20px]" : "text-[40px] md:text-[46px]"}`}>{d.biz_name}</p>
            <p className={`text-gray-600 ${small ? "text-[10.5px]" : "text-[15px]"}`}>{[d.address, d.city].filter(Boolean).join(", ")}</p>
            <p className={`font-bold text-gray-800 ${small ? "text-[10.5px]" : "text-[15px]"}`}>{[d.phone && `☎ ${d.phone}`, web && `🌐 ${web}`].filter(Boolean).join("   ")}</p>
          </div>
          <div className="shrink-0 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt="QR code to the business page" className={small ? "h-[64px] w-[64px]" : "h-[120px] w-[120px]"} />
            <p className={`mt-1 text-gray-500 ${small ? "text-[7.5px]" : "text-[10.5px]"}`}>Scan for hours &amp; map</p>
          </div>
        </div>
        <div className={`rounded-2xl ${small ? "mt-3 p-3" : "mt-6 p-5"}`} style={{ background: `${acc}10` }}>
          <p className={`font-black leading-tight ${small ? "text-[16px]" : "text-[30px]"}`} style={{ color: acc }}>{d.title}</p>
          {d.details && <p className={`mt-1 text-gray-700 ${small ? "line-clamp-2 text-[10.5px]" : "text-[15.5px]"}`}>{d.details}</p>}
        </div>
        <div className={`flex flex-wrap items-end justify-between gap-3 ${small ? "mt-3" : "mt-6"}`}>
          {d.code ? <div><p className={`font-black uppercase tracking-[.16em] text-gray-500 ${small ? "text-[8.5px]" : "text-[11px]"}`}>Show or say code</p><p className={`mt-1 inline-block rounded-xl px-4 font-mono font-black tracking-[.12em] text-white shadow ${small ? "py-1 text-[17px]" : "py-2 text-[30px]"}`} style={{ background: acc }}>{d.code}</p></div> : <p className={`font-bold ${small ? "text-[12px]" : "text-[16px]"}`}>Show this coupon at {d.biz_name}</p>}
          <p className={`rounded-full px-3 py-1 font-bold text-white ${small ? "text-[10.5px]" : "text-[14px]"}`} style={{ background: ink }}>Valid {from} – {until}</p>
        </div>
        <p className={`text-gray-400 ${small ? "mt-2 text-[7.5px]" : "mt-4 text-[10.5px]"}`}>Offer set by the business, which honors it on its own terms. One per customer unless the business says otherwise. Found in the {site.name} Business Directory · {site.domain}</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f6f5f1] print:bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "Offer", name: d.title, description: d.details || d.title, url: `https://${site.domain}/directory/coupon/${d.id}`, validThrough: new Date(d.expires_at).toISOString().slice(0, 10), offeredBy: { "@type": "LocalBusiness", name: d.biz_name, address: [d.address, d.city].filter(Boolean).join(", "), telephone: d.phone || undefined, url }, ...(d.code ? { serialNumber: d.code } : {}) }) }} />
      <style>{`@media print{@page{size:letter;margin:.4in}.coupon{break-inside:avoid}}`}</style>
      <div className="mx-auto max-w-[900px] px-4 py-6 print:hidden">
        <p className="text-[14px] font-bold"><a href={`/directory/listing/${d.biz_slug}`} className="hover:underline">‹ {d.biz_name}</a> · <a href={`/directory/deals/${d.city_slug}`} className="hover:underline">More coupons in {d.city}</a></p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <PrintButton label="Print coupon" className="rounded-full px-6 py-3 text-[15px] font-black text-white shadow" style={{ background: acc }} />
          <a href={`/directory/coupon/${d.id}`} className={`rounded-full px-4 py-2.5 text-[14px] font-bold ring-1 ${four ? "bg-white ring-gray-300" : "bg-gray-900 text-white ring-gray-900"}`}>1 per page</a>
          <a href={`/directory/coupon/${d.id}?n=4`} className={`rounded-full px-4 py-2.5 text-[14px] font-bold ring-1 ${four ? "bg-gray-900 text-white ring-gray-900" : "bg-white ring-gray-300"}`}>4 per page (cut out)</a>
          <span className="text-[13.5px] text-gray-500">Tip: choose “Save as PDF” in the print window to keep a copy.</span>
        </div>
        <div className="mt-4 rounded-xl bg-white p-4 text-[14.5px] leading-relaxed text-gray-700 ring-1 ring-black/10 print:hidden">
          <b className="text-gray-900">How to use it.</b> In store: show this page on your phone or print it. Online: enter the code at checkout on the business&rsquo;s website.
          Valid until {new Date(d.expires_at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}, under the conditions shown.
          Offered by {d.biz_name}; the discount is given by the business.
        </div>
      </div>
      <main className="mx-auto max-w-[900px] px-4 pb-10 print:max-w-none print:p-0">
        {four ? <div className="grid grid-cols-2 gap-4 print:gap-3">{[0, 1, 2, 3].map((i) => <div key={i}>{card(true)}</div>)}</div> : card(false)}
      </main>
    </div>
  );
}
