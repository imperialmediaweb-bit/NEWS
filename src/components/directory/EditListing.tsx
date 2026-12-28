"use client";

import { useState } from "react";
import { DIR_CATEGORIES } from "@/lib/directory-categories";

/** The owner's edit form: free, no plans, saved at once. */
export default function EditListing({ token, businessId, slug, initial, hidden, live, acc }: { token: string; businessId: number; slug: string; initial: Record<string, string>; hidden: boolean; live: boolean; acc: string }) {
  const [f, setF] = useState(initial);
  const [hide, setHide] = useState(hidden);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = (k: string) => (e: { target: { value: string } }) => { const v = e.target.value; setF((x) => ({ ...x, [k]: v })); };
  const field = "mt-1 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-3 text-[16px] font-normal focus:border-gray-900 focus:outline-none focus:ring-4 focus:ring-gray-900/10";
  const input = (k: string, label: string, type = "text", hint = "") => (
    <label className="block text-[15px] font-bold">{label}<input value={f[k]} onChange={set(k)} type={type} maxLength={300} placeholder={hint} className={field} /></label>
  );

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setMsg(null);
    const data = new FormData(e.currentTarget);
    for (const [k, v] of Object.entries(f)) data.set(k, v);
    data.set("token", token); data.set("business_id", String(businessId));
    if (hide) data.set("hide_address", "on");
    const r = await fetch("/api/directory/owner-edit", { method: "POST", body: data }).then(async (x) => ({ ok: x.ok, j: await x.json() })).catch(() => null);
    setBusy(false);
    if (!r?.ok) { setMsg({ ok: false, text: r?.j?.error || "Your changes were not saved. Check your connection and try again." }); return; }
    const waits = (r.j.waiting as string[]).map((k) => (k === "city" ? "town" : k)).join(" and ");
    const saved = r.j.changed ? (live ? "Saved. Your page shows the changes now." : "Saved. Your page will show the changes when it goes live.") : waits ? "" : "Nothing was different, so nothing changed.";
    setMsg({ ok: true, text: `${saved}${waits ? ` The new ${waits} will show after our staff checks it.` : ""}`.trim() });
  }

  return (
    <form onSubmit={save} className="mt-7 space-y-5 rounded-2xl bg-white p-5 shadow-sm md:p-8">
      <div className="grid gap-5 md:grid-cols-2">
        {input("phone", "Phone", "tel")}
        {input("website", "Website")}
      </div>
      <fieldset className="rounded-xl border-2 border-gray-200 p-4">
        <legend className="px-1 text-[15px] font-bold">Address</legend>
        <label className="flex cursor-pointer items-start gap-3 text-[16px]">
          <input type="checkbox" checked={hide} onChange={(e) => setHide(e.target.checked)} className="mt-1 h-5 w-5 shrink-0" />
          <span><b>Don&apos;t show my street address.</b> We go to the customer. Your page says “Serves the {f.city} area”, with no map and no directions.</span>
        </label>
        {!hide && <div className="mt-4 grid gap-5 md:grid-cols-[1fr_140px]">{input("address", "Street address")}{input("zip", "ZIP code")}</div>}
      </fieldset>
      {input("hours", "Opening hours", "text", "Mon-Fri 8am-5pm, or: By appointment only")}
      <label className="block text-[15px] font-bold">Description<textarea value={f.description} onChange={set("description")} rows={6} maxLength={2000} className={field} /></label>
      <label className="block text-[15px] font-bold">Category<select value={f.category} onChange={set("category")} required className={field}><option value="">Choose…</option>{DIR_CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.group}: {c.name}</option>)}</select></label>
      <div className="grid gap-5 md:grid-cols-2">
        {input("facebook", "Facebook page")}
        {input("instagram", "Instagram")}
      </div>
      <label className="block text-[15px] font-bold">New photo <span className="font-normal text-gray-600">(replaces the one on your page)</span><input name="photo" type="file" accept="image/jpeg,image/png,image/webp" className="mt-2 block w-full text-[15px] font-normal" /></label>
      <div className="border-t border-gray-200 pt-5">
        <div className="grid gap-5 md:grid-cols-2">
          {input("name", "Business name")}
          {input("city", "Town")}
        </div>
        <p className="mt-2 text-[14.5px] text-gray-600">Our staff checks a new name or town before it shows. Everything else shows right away.</p>
      </div>
      {msg && <p role="status" className={`rounded-xl p-4 text-[16px] font-bold ${msg.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-900"}`}>{msg.text}{msg.ok && live && <> <a href={`/directory/listing/${slug}`} className="underline">See your page</a></>}</p>}
      <button disabled={busy} className="w-full rounded-xl px-6 py-4 text-[18px] font-black text-white disabled:opacity-60" style={{ background: acc }}>{busy ? "Saving…" : "Save changes"}</button>
    </form>
  );
}
