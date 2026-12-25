"use client";

import { useState } from "react";
import { expressCodes, isExpressCode } from "@/lib/deal-express";

export default function DealForm({ slug, price, siteName, abbr, accent }: { slug: string; price: string; siteName: string; abbr: string; accent: string }) {
  const [f, setF] = useState<Record<string, string>>({ days: "14" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr(null);
    const r = await fetch("/api/directory/deal", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, slug }) }).then(async (x) => ({ ok: x.ok, j: await x.json() })).catch(() => null);
    if (r?.ok && r.j.url) { window.location.href = r.j.url; return; }
    setErr(r?.j?.error || "Something went wrong. Nothing was charged."); setBusy(false);
  }
  const input = "mt-1 w-full border border-gray-300 bg-white px-3 py-2.5 text-[16px] focus:border-gray-900 focus:outline-none";
  return (
    <form onSubmit={submit} className="mt-6 grid gap-4 bg-white p-6 shadow-sm md:grid-cols-2">
      <div className="rounded-xl bg-gray-50 p-4 text-[14.5px] leading-relaxed text-gray-700 ring-1 ring-black/5 md:col-span-2">
        <b className="block text-[15.5px] text-gray-900">How coupons work</b>
        <ol className="mt-1 list-decimal space-y-0.5 pl-5">
          <li>Write your offer and its conditions.</li>
          <li>Choose where it&rsquo;s used: in store, online, or both.</li>
          <li>You get a code for free, or use your own code ($19).</li>
          <li>Customers show it at the counter, print it, or enter the code on your website.</li>
          <li>By posting a coupon you agree to honor it while it runs, under the conditions you wrote.</li>
        </ol>
      </div>
      <label className="text-[14px] font-bold md:col-span-2">The deal, in a few words<input data-voice value={f.title || ""} onChange={set("title")} maxLength={90} required className={input} placeholder="20% off any oil change" /></label>
      <div className="md:col-span-2"><p className="text-[14px] font-bold">Where can customers use it?</p>
        <div className="mt-1.5 flex flex-wrap gap-2">{["In store", "Online", "In store and online"].map((w) => (
          <button type="button" key={w} onClick={() => setF((x) => ({ ...x, where: w }))} aria-pressed={(f.where || "In store") === w}
            className={`rounded-full border-2 px-4 py-2 text-[14px] font-bold ${(f.where || "In store") === w ? "border-gray-900 bg-gray-900 text-white" : "border-gray-300 text-gray-700"}`}>{w}</button>))}</div></div>
      <label className="text-[14px] font-bold md:col-span-2">Details <span className="font-normal text-gray-500">(conditions, how to redeem)</span><textarea data-voice value={f.details || ""} onChange={set("details")} maxLength={400} rows={3} className={input} placeholder="Show this page at the counter. Not valid with other offers." /></label>
      <div className="md:col-span-2">
        <p className="text-[14px] font-bold">Free with an {siteName} code <span className="font-normal text-gray-500">(for confirmed owners, 14 days)</span></p>
        <div className="mt-2 flex flex-wrap gap-2">
          {expressCodes(abbr).map((c, i) => [c, ["10% off", "15% off", "25% off", "Free extra"][i]]).map(([c, t]) => (
            <button key={c} type="button" onClick={() => setF((x) => ({ ...x, code: c, title: x.title || (t === "Free extra" ? `A free extra with code ${c}` : `${t} with code ${c}`) }))} className={`rounded-full border px-3.5 py-1.5 font-mono text-[13.5px] font-black ${f.code === c ? "text-white" : "bg-white"}`} style={f.code === c ? { background: accent, borderColor: accent } : { borderColor: accent, color: accent }}>{c}</button>
          ))}
        </div>
        <p className="mt-1 text-[12.5px] text-gray-500">Customers show or say the code. Every deal also gets a printable coupon with a QR code to your page.</p>
      </div>
      <label className="text-[14px] font-bold">Coupon code <span className="font-normal text-gray-500">(optional)</span><input value={f.code || ""} onChange={set("code")} maxLength={30} className={input} placeholder="SAVE20" /></label>
      <label className="text-[14px] font-bold">Runs for
        <select value={f.days} onChange={set("days")} className={input}>{[7, 14, 21, 30].map((d) => <option key={d} value={d}>{d} days</option>)}</select>
      </label>
      <label className="text-[14px] font-bold">Your name<input value={f.name || ""} onChange={set("name")} required maxLength={120} className={input} /></label>
      <label className="text-[14px] font-bold">Email<input type="email" value={f.email || ""} onChange={set("email")} required maxLength={200} className={input} /></label>
      <input value={f.website || ""} onChange={set("website")} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      {/* live preview */}
      <div className="md:col-span-2 rounded-xl border-2 border-dashed p-4" style={{ borderColor: accent }}>
        <p className="text-[11px] font-black uppercase tracking-[.18em]" style={{ color: accent }}>🏷 Deal · preview</p>
        <p className="mt-1 text-[20px] font-black">{f.title || "Your deal"}</p>
        {f.details && <p className="mt-1 text-[14.5px] text-gray-700">{f.details}</p>}
        {f.code && <p className="mt-2 inline-block rounded border-2 border-dashed px-3 py-1 font-mono text-[15px] font-bold" style={{ borderColor: accent }}>{f.code}</p>}
      </div>
      <label className="flex items-start gap-2 text-[13.5px] text-gray-700 md:col-span-2"><input type="checkbox" checked={f.consent === "on"} onChange={(e) => setF((x) => ({ ...x, consent: e.target.checked ? "on" : "" }))} required className="mt-1" /><span>The offer is real and I will honor it. {siteName} may remove deals that are misleading (with a refund).</span></label>
      {err && <p className="bg-red-50 p-3 text-[14px] font-semibold text-red-800 md:col-span-2">{err}</p>}
      <button disabled={busy} className="px-6 py-4 text-[16px] font-black uppercase tracking-wider text-white disabled:opacity-60 md:col-span-2" style={{ background: accent }}>{busy ? "One moment…" : isExpressCode(f.code || "", abbr, siteName) ? "Post my free Express coupon" : `Post my deal · ${price}`}</button>
    </form>
  );
}
