"use client";
import { useState } from "react";

/** "Add a photo" for customers; it shows on the page only after approval. */
export default function CustomerPhotoUpload({ businessId, name, acc }: { businessId: number; name: string; acc: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true);
    const fd = new FormData(e.currentTarget); fd.set("business_id", String(businessId));
    const r = await fetch("/api/directory/customer-photo", { method: "POST", body: fd }).then(async (x) => ({ ok: x.ok, j: await x.json() })).catch(() => null);
    setBusy(false);
    setMsg(r?.ok ? { ok: true, t: `Thank you! Your photo is sent to ${name} and appears here once approved.` } : { ok: false, t: r?.j?.error || "Upload failed, please try again." });
  }
  if (!open) return <button onClick={() => setOpen(true)} className="rounded-full border-2 px-5 py-2.5 text-[15px] font-black" style={{ borderColor: acc, color: acc }}>📷 Add a photo</button>;
  const field = "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-[15px]";
  return (
    <form onSubmit={send} className="max-w-[520px] space-y-2.5 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
      <input type="file" name="photo" accept="image/*" required className="block w-full text-[15px]" />
      <input name="caption" maxLength={140} placeholder="Caption (optional), e.g. Brisket plate" className={field} />
      <div className="grid gap-2.5 sm:grid-cols-2">
        <input name="name" required maxLength={80} placeholder="Your first name" className={field} />
        <input name="email" type="email" required maxLength={200} placeholder="Email (not shown)" className={field} />
      </div>
      <label className="flex items-start gap-2 text-[13.5px]"><input type="checkbox" name="consent" required className="mt-1" /> I took this photo and agree it can be shown on this page.</label>
      <input name="company_url" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <button disabled={busy} className="rounded-full px-5 py-2.5 text-[15px] font-black text-white disabled:opacity-60" style={{ background: acc }}>{busy ? "Uploading…" : "Send photo"}</button>
      {msg && <p className={`rounded p-3 text-[14.5px] font-semibold ${msg.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>{msg.t}</p>}
    </form>
  );
}
