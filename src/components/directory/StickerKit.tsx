"use client";
import { useState } from "react";

/** Owner panel: download the window / car sticker and the website badge, then show us to earn one free article. */
export default function StickerKit({ token, businessId, slug, domain, siteName, acc, ink, status }: {
  token: string; businessId: number; slug: string; domain: string; siteName: string; acc: string; ink: string; status: "none" | "approved" | "used";
}) {
  const [st, setSt] = useState(status);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState("");
  const listing = `https://${domain}/directory/listing/${slug}`;
  const code = `<a href="${listing}" target="_blank" rel="noopener"><img src="https://${domain}/api/directory/badge?b=${slug}" alt="${siteName}: verified local business" width="440" height="150"></a>`;
  const widget = `<iframe src="https://${domain}/embed/reviews/${slug}" title="Reviews on ${siteName}" width="100%" height="420" style="border:0;max-width:520px" loading="lazy"></iframe>\n<p><a href="${listing}">Read our reviews on ${siteName}</a></p>`;
  const send = async (fd: FormData) => {
    setBusy(true); setMsg("");
    fd.set("token", token); fd.set("business_id", String(businessId));
    const j = await fetch("/api/directory/sticker-reward", { method: "POST", body: fd }).then((r) => r.json()).catch(() => ({ error: "Something went wrong. Try again." }));
    setBusy(false);
    if (j.approved) { setSt("approved"); setMsg(""); } else setMsg(j.error || "Not approved.");
  };
  return (
    <div className="mt-3 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
      <p className="pf-display text-[22px] font-black" style={{ color: ink }}>Your free marketing kit</p>
      <p className="mt-1 text-[14.5px] text-gray-700">Print, stick and share. Every QR code opens your page on {siteName}: hours, reviews, directions and a message button.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <a href={`/api/directory/qr?b=${slug}&format=window&download=1`} className="rounded-xl border border-gray-200 p-3 text-center hover:border-gray-900">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/directory/qr?b=${slug}&format=window`} alt="Window sticker" className="mx-auto h-36 w-auto" loading="lazy" />
          <span className="mt-2 block text-[14px] font-bold">Window sticker ↓</span>
        </a>
        <a href={`/api/directory/qr?b=${slug}&format=car&download=1`} className="rounded-xl border border-gray-200 p-3 text-center hover:border-gray-900">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/directory/qr?b=${slug}&format=car`} alt="Car sticker" className="mx-auto h-36 w-auto object-contain" loading="lazy" />
          <span className="mt-2 block text-[14px] font-bold">Car / van sticker ↓</span>
        </a>
        {([["door", "Round door decal", "h-36"], ["tent", "Table tent (fold in half)", "h-36"], ["card", "Thank-you card for customers", "h-24"]] as const).map(([f, label, h]) => (
          <a key={f} href={`/api/directory/qr?b=${slug}&format=${f}&download=1`} className="rounded-xl border border-gray-200 p-3 text-center hover:border-gray-900">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/directory/qr?b=${slug}&format=${f}`} alt={label} className={`mx-auto ${h} w-auto`} loading="lazy" />
            <span className="mt-2 block text-[14px] font-bold">{label} ↓</span>
          </a>
        ))}
        <a href={`/directory/certificate/${slug}`} target="_blank" rel="noopener" className="rounded-xl border border-gray-200 p-3 text-center hover:border-gray-900">
          <span className="grid h-36 place-items-center rounded-lg bg-[#f8f3e6] text-[46px]" aria-hidden>📜</span>
          <span className="mt-2 block text-[14px] font-bold">Certificate (print / PDF) ↗</span>
        </a>
        <a href={`/api/directory/qr?b=${slug}&format=sign`} target="_blank" rel="noopener" className="rounded-xl border border-gray-200 p-3 text-center hover:border-gray-900">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/directory/qr?b=${slug}&format=sign`} alt="Review us sign" className="mx-auto h-36 w-auto" loading="lazy" />
          <span className="mt-2 block text-[14px] font-bold">“Review us” counter sign ↗</span>
        </a>
        <a href={`/api/directory/qr?b=${slug}&format=social&download=1`} className="rounded-xl border border-gray-200 p-3 text-center hover:border-gray-900">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/directory/qr?b=${slug}&format=social`} alt="Social media post" className="mx-auto h-36 w-auto" loading="lazy" />
          <span className="mt-2 block text-[14px] font-bold">Facebook / Instagram post ↓</span>
        </a>
        <div className="rounded-xl border border-gray-200 p-3 text-center">
          <p className="text-[14px] font-bold">Share your page</p>
          <div className="mt-3 grid gap-2">
            <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(listing)}`} target="_blank" rel="noopener" className="rounded-lg bg-[#1877f2] py-2 text-[13.5px] font-bold text-white">Share on Facebook</a>
            <a href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(listing)}`} target="_blank" rel="noopener" className="rounded-lg bg-[#0a66c2] py-2 text-[13.5px] font-bold text-white">Share on LinkedIn</a>
            <a href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(listing)}&text=${encodeURIComponent(`Find us on ${siteName}`)}`} target="_blank" rel="noopener" className="rounded-lg bg-gray-900 py-2 text-[13.5px] font-bold text-white">Share on X</a>
          </div>
          <p className="mt-2 text-[12px] text-gray-500">Add the link to your Google Business Profile, Instagram bio and Linktree too.</p>
        </div>
        <div className="rounded-xl border border-gray-200 p-3">
          <p className="text-[14px] font-bold">✉️ Email signature</p>
          <textarea readOnly value={`Find us on ${siteName}: ${listing}`} onFocus={(e) => e.currentTarget.select()} className="mt-2 h-24 w-full rounded border p-2 text-[12px]" aria-label="Email signature line" />
          <span className="block text-center text-[12.5px] text-gray-500">Paste it under your name in every email</span>
        </div>
        <div className="rounded-xl border border-gray-200 p-3 sm:col-span-2">
          <p className="text-[14px] font-bold">⭐ Live reviews widget for your website</p>
          <p className="text-[12.5px] text-gray-500">Shows your rating, your Express Score and your 3 latest reviews. Updates by itself.</p>
          <textarea readOnly value={widget} onFocus={(e) => e.currentTarget.select()} className="mt-2 h-24 w-full rounded border p-2 font-mono text-[10.5px]" aria-label="Reviews widget code" />
          <a href={`/embed/reviews/${slug}`} target="_blank" rel="noopener" className="text-[13px] font-bold underline">Preview the widget ↗</a>
        </div>
        <div className="rounded-xl border border-gray-200 p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/directory/badge?b=${slug}`} alt="Website badge" width={264} height={90} className="mx-auto" />
          <textarea readOnly value={code} onFocus={(e) => e.currentTarget.select()} className="mt-2 h-20 w-full rounded border p-2 font-mono text-[10.5px]" aria-label="Badge code for your website" />
          <span className="block text-center text-[13px] font-bold">Website badge: copy the code</span>
          <span className="mt-1 block text-center text-[12px] text-gray-500">Paste it in an “HTML” or “Embed” block: WordPress, Wix, Squarespace, Shopify, GoDaddy. It updates by itself when you get new reviews.</span>
        </div>
      </div>
      <div className="mt-4 rounded-xl p-4" style={{ background: `${acc}14` }}>
        {st === "approved" ? (
          <>
            <p className="text-[16px] font-black">🎉 Your free article is ready</p>
            <p className="mt-1 text-[14.5px] text-gray-700">Thank you for showing {siteName}. Tell your story in your own words; it runs in {siteName}, free.</p>
            <a href={`/meet-the-owner?t=${encodeURIComponent(token)}&rb=${businessId}`} className="mt-3 inline-block rounded-full px-5 py-2.5 text-[14.5px] font-black text-white" style={{ background: acc }}>Write my free article ›</a>
          </>
        ) : st === "used" ? (
          <p className="text-[15px] font-bold">✓ You used your free article. Thank you!</p>
        ) : (
          <>
            <p className="text-[16px] font-black">Put it up, get a free article in {siteName}</p>
            <p className="mt-1 text-[14.5px] text-gray-700">Send a photo of the sticker on your window, door or vehicle, or the address of the page on your website with the badge. Once per business.</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="block rounded-lg border border-dashed border-gray-400 bg-white p-3 text-[14px] font-bold">📷 Photo of the sticker
                <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) { const fd = new FormData(); fd.set("photo", f); send(fd); } }} className="mt-2 block w-full text-[13px] font-normal" />
              </label>
              <form onSubmit={(e) => { e.preventDefault(); const fd = new FormData(); fd.set("page_url", page); send(fd); }} className="rounded-lg border border-dashed border-gray-400 bg-white p-3">
                <p className="text-[14px] font-bold">🔗 Page with the badge</p>
                <div className="mt-2 flex gap-2"><input value={page} onChange={(e) => setPage(e.target.value)} type="url" required placeholder="https://yourwebsite.com" className="min-w-0 flex-1 rounded border px-2 py-1.5 text-[13.5px]" /><button disabled={busy} className="rounded px-3 text-[13.5px] font-black text-white disabled:opacity-50" style={{ background: ink }}>Check</button></div>
              </form>
            </div>
            {busy && <p className="mt-2 text-[13.5px] font-semibold text-gray-600">Checking…</p>}
            {msg && <p className="mt-2 text-[13.5px] font-semibold text-red-700">{msg}</p>}
          </>
        )}
      </div>
    </div>
  );
}
