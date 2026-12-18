"use client";

import { useState } from "react";

/** Free for every owner: the business logo, shown next to the name on the listing. */
export default function LogoUpload({ token, businessId, current, acc }: { token: string; businessId: number; current: string | null; acc: string }) {
  const [url, setUrl] = useState(current);
  const [msg, setMsg] = useState("");
  async function pick(file?: File) {
    if (!file) return;
    setMsg("Uploading…");
    const fd = new FormData(); fd.append("token", token); fd.append("business_id", String(businessId)); fd.append("kind", "logo"); fd.append("photo", file);
    const j = await fetch("/api/directory/pro-photo", { method: "POST", body: fd }).then((r) => r.json()).catch(() => ({ error: "Upload failed." }));
    if (j.url) { setUrl(j.url); setMsg("✓ Your logo is on your page."); } else setMsg(j.error || "Upload failed.");
  }
  return (
    <div className="mt-4 flex items-center gap-4 rounded-xl bg-white p-4 shadow-sm">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url ? <img src={url} alt="Your logo" className="h-16 w-16 rounded-full bg-white object-contain p-1 ring-1 ring-black/10" /> : <span className="grid h-16 w-16 place-items-center rounded-full bg-gray-100 text-[12px] font-bold text-gray-500">Logo</span>}
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-black">Your logo</p>
        <p className="text-[13px] text-gray-600">Shown next to your name on your page. JPG or PNG. Free.</p>
        {msg && <p className="mt-1 text-[13px] font-bold text-gray-700">{msg}</p>}
      </div>
      <label className="cursor-pointer rounded-full px-4 py-2 text-[13.5px] font-black text-white" style={{ background: acc }}>{url ? "Change" : "Upload"}<input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => pick(e.target.files?.[0])} /></label>
    </div>
  );
}
