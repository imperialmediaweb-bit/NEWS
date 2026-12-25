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
export const metadata: Metadata = { robots: { index: false, follow: true }, title: "Printable coupon" };

type Row = { id: number; title: string; details: string | null; code: string | null; expires_at: string; biz_name: string; biz_slug: string; address: string | null; city: string; phone: string | null };

export default async function Coupon({ params, searchParams }: { params: { id: string }; searchParams: { n?: string } }) {
  const site = siteFromHeaders();
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  await dirSchema();
  const { rows } = await pool.query(`SELECT d.id, d.title, d.details, d.code, d.expires_at, b.name AS biz_name, b.slug AS biz_slug, b.address, b.city, b.phone
    FROM business_deals d JOIN businesses b ON b.id = d.business_id
    WHERE d.id = $1 AND d.site_slug = $2 AND d.status = 'live' AND d.expires_at >= current_date AND b.status = 'active'`, [id, site.slug]);
  const d = rows[0] as Row | undefined;
  if (!d) notFound();
  const m = mockupOf(site.slug);
  const ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  const url = `https://${site.domain}/directory/listing/${d.biz_slug}`;
  const qr = await QRCode.toDataURL(url, { margin: 0, width: 260, color: { dark: "#111111", light: "#ffffff" } });
  const until = new Date(d.expires_at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  const four = searchParams.n === "4";
  const express = !!d.code && /EXPRESS/i.test(d.code);

  const card = (small: boolean) => (
    <div className={`coupon relative overflow-hidden rounded-2xl border-[3px] border-dashed bg-white ${small ? "p-5" : "p-8 md:p-10"}`} style={{ borderColor: ink }}>
      <div className="flex items-center justify-between gap-3 border-b pb-2.5" style={{ borderColor: `${ink}1f` }}>
        <span className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/logos/${site.slug}.svg`} alt={site.name} className={small ? "h-[22px] w-auto" : "h-[30px] w-auto"} />
          <span className={`font-bold uppercase tracking-[.16em] text-gray-500 ${small ? "text-[8px]" : "text-[10px]"}`}>Business Directory</span>
        </span>
        {express && <span className={`rounded-full px-2.5 py-0.5 font-black uppercase tracking-wider text-white ${small ? "text-[9px]" : "text-[11px]"}`} style={{ background: acc }}>Coupon</span>}
      </div>
      <div className={`flex gap-5 ${small ? "mt-3" : "mt-6"}`}>
        <div className="min-w-0 flex-1">
          <p className={`pf-display font-black leading-[1.05] text-gray-950 ${small ? "text-[22px]" : "text-[42px] md:text-[50px]"}`}>{d.biz_name}</p>
          <p className={`text-gray-600 ${small ? "text-[11px]" : "text-[15px]"}`}>{[d.address, d.city].filter(Boolean).join(", ")}{d.phone ? ` · ${d.phone}` : ""}</p>
          <p className={`font-black leading-tight ${small ? "mt-2 text-[17px]" : "mt-5 text-[28px]"}`} style={{ color: acc }}>{d.title}</p>
          {d.details && <p className={`mt-2 text-gray-700 ${small ? "line-clamp-2 text-[11px]" : "text-[15.5px]"}`}>{d.details}</p>}
        </div>
        <div className="shrink-0 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="QR code to the business page" className={small ? "h-[78px] w-[78px]" : "h-[130px] w-[130px]"} />
          <p className={`mt-1 text-gray-500 ${small ? "text-[8px]" : "text-[10.5px]"}`}>Scan for hours &amp; map</p>
        </div>
      </div>
      <div className={`flex flex-wrap items-end justify-between gap-3 ${small ? "mt-3" : "mt-7"}`}>
        {d.code ? <div><p className={`font-black uppercase tracking-[.16em] text-gray-500 ${small ? "text-[9px]" : "text-[11px]"}`}>Show or say code</p><p className={`mt-1 inline-block rounded-lg border-2 px-3 font-mono font-black tracking-[.12em] ${small ? "py-0.5 text-[18px]" : "py-1.5 text-[30px]"}`} style={{ borderColor: acc, color: acc }}>{d.code}</p></div> : <p className={`font-bold ${small ? "text-[12px]" : "text-[16px]"}`}>Show this coupon at {d.biz_name}</p>}
        <p className={`font-bold text-gray-800 ${small ? "text-[11px]" : "text-[15px]"}`}>Valid until {until}</p>
      </div>
      <p className={`text-gray-400 ${small ? "mt-2 text-[8px]" : "mt-4 text-[10.5px]"}`}>Offer set by the business, which honors it on its own terms. One per customer unless the business says otherwise. Found in the {site.name} Business Directory · {site.domain}</p>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f6f5f1] print:bg-white">
      <style>{`@media print{@page{size:letter;margin:.4in}.coupon{break-inside:avoid}}`}</style>
      <div className="mx-auto max-w-[900px] px-4 py-6 print:hidden">
        <a href={`/directory/listing/${d.biz_slug}`} className="text-[14px] font-bold hover:underline">‹ {d.biz_name}</a>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <PrintButton className="rounded-full px-6 py-3 text-[15px] font-black text-white shadow" style={{ background: acc }} />
          <a href={`/directory/coupon/${d.id}`} className={`rounded-full px-4 py-2.5 text-[14px] font-bold ring-1 ${four ? "bg-white ring-gray-300" : "bg-gray-900 text-white ring-gray-900"}`}>1 per page</a>
          <a href={`/directory/coupon/${d.id}?n=4`} className={`rounded-full px-4 py-2.5 text-[14px] font-bold ring-1 ${four ? "bg-gray-900 text-white ring-gray-900" : "bg-white ring-gray-300"}`}>4 per page (cut out)</a>
          <span className="text-[13.5px] text-gray-500">Tip: choose “Save as PDF” in the print window to keep a copy.</span>
        </div>
      </div>
      <main className="mx-auto max-w-[900px] px-4 pb-10 print:max-w-none print:p-0">
        {four ? <div className="grid grid-cols-2 gap-4 print:gap-3">{[0, 1, 2, 3].map((i) => <div key={i}>{card(true)}</div>)}</div> : card(false)}
      </main>
    </div>
  );
}
