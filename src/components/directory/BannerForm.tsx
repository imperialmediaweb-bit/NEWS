"use client";
import { useState } from "react";

/** Banner order: one line, 3 or 7 days, receipt email; the preview updates as they type. */
export default function BannerForm({ slug, name, img, isLogo, fallback, acc, p3, p7 }: { slug: string; name: string; img: string | null; isLogo: boolean; fallback: string; acc: string; p3: string; p7: string }) {
  const [line, setLine] = useState(""); const [days, setDays] = useState("7"); const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  async function go(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const r = await fetch("/api/directory/banner", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, line, days, email }) }).then((x) => x.json()).catch(() => null);
    if (r?.url) { window.location.href = r.url; return; }
    setBusy(false); setErr(r?.error || "Something went wrong. Please try again.");
  }
  const field = "mt-1.5 w-full rounded-xl border border-gray-300 px-4 py-3 text-[16px] focus:border-gray-900 focus:outline-none focus:ring-4 focus:ring-gray-200";
  return (
    <form onSubmit={go}>
      <p className="text-[12px] font-black uppercase tracking-widest text-gray-500">Preview</p>
      <div className="relative mt-2 flex items-center gap-4 overflow-hidden rounded-2xl bg-white p-4 shadow-[0_14px_40px_-24px_rgba(0,0,0,.35)] ring-1 ring-black/5 md:p-5">
        <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: acc }} />
        {img
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={img} alt="" className={`h-16 w-16 shrink-0 rounded-xl bg-white ring-1 ring-black/10 ${isLogo ? "object-contain p-1" : "object-cover"}`} />
          : <span className="pf-display grid h-14 w-14 shrink-0 place-items-center rounded-xl text-[22px] font-black text-white" style={{ background: acc }}>{name.charAt(0)}</span>}
        <span className="min-w-0 flex-1">
          <span className="block text-[10.5px] font-black uppercase tracking-[.2em] text-gray-400">Sponsored</span>
          <span className="pf-display block truncate text-[21px] font-black leading-tight text-gray-900">{name}</span>
          <span className="mt-0.5 block text-[14px] text-gray-600">{line || fallback}</span>
        </span>
        <span className="hidden shrink-0 rounded-full px-5 py-2.5 text-[14px] font-black text-white sm:block" style={{ background: acc }}>Visit ›</span>
      </div>
      <label className="mt-6 block text-[15px] font-bold">Your line <span className="font-normal text-gray-500">(up to 90 characters)</span>
        <input value={line} onChange={(e) => setLine(e.target.value)} maxLength={90} data-voice placeholder="Family dentist in Austin. New patients welcome." className={field} />
      </label>
      <p className="mt-5 text-[15px] font-bold">How long?</p>
      <div className="mt-2 grid grid-cols-2 gap-3">
        {[["3", "3 days", p3], ["7", "7 days", p7]].map(([v, l, p]) => (
          <button type="button" key={v} onClick={() => setDays(v)} aria-pressed={days === v}
            className={`rounded-2xl border-2 p-4 text-left transition ${days === v ? "border-gray-900 bg-gray-50" : "border-gray-200 hover:border-gray-400"}`}>
            <b className="block text-[16px]">{l}</b><span className="text-[26px] font-black">{p}</span>
          </button>
        ))}
      </div>
      <label className="mt-5 block text-[15px] font-bold">Email for the receipt
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className={field} />
      </label>
      <button disabled={busy} className="mt-6 w-full rounded-xl px-6 py-4 text-[17px] font-black text-white shadow disabled:opacity-60" style={{ background: acc }}>
        {busy ? "Opening checkout…" : `Continue to secure payment · ${days === "3" ? p3 : p7}`}
      </button>
      {err && <p className="mt-3 text-[15px] text-red-700">{err}</p>}
      <p className="mt-3 text-center text-[13px] text-gray-500">One-time payment, no renewal. Starts as soon as you pay. Secure checkout by Stripe.</p>
    </form>
  );
}
