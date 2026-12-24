"use client";
import { useState } from "react";

/** Owner dashboard: post an event (free); it shows on the listing and the town guide. */
export default function EventForm({ token, businessId, events }: { token: string; businessId: number; events: { id: number; title: string; starts_on: string }[] }) {
  const [list, setList] = useState(events);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function call(body: Record<string, unknown>) {
    return fetch("/api/directory/event", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, business_id: businessId, ...body }) }).then(async (x) => ({ ok: x.ok, j: await x.json() })).catch(() => null);
  }
  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true);
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const r = await call(f); setBusy(false);
    if (r?.ok) { setList([...list, { id: Date.now(), title: f.title, starts_on: f.date }]); setMsg({ ok: true, t: "Posted. It shows on your page and in your town's guide." }); e.currentTarget.reset(); }
    else setMsg({ ok: false, t: r?.j?.error || "Something went wrong." });
  }
  const field = "w-full rounded border border-gray-300 bg-white px-3 py-2 text-[15px]";
  return (
    <div className="mt-4 rounded-lg bg-white p-4 text-[15px] shadow-sm ring-1 ring-black/5">
      <b>📅 Post an event</b> <span className="text-gray-600">An opening, a sale, a tasting or a class: free, shown on your page and in your town&apos;s guide.</span>
      {list.length > 0 && <ul className="mt-2 space-y-1 text-[14px]">{list.map((x) => <li key={x.id} className="flex justify-between gap-2"><span>{x.starts_on} · {x.title}</span><button onClick={async () => { await call({ delete: x.id }); setList(list.filter((y) => y.id !== x.id)); }} className="text-gray-500 underline">Delete</button></li>)}</ul>}
      <form onSubmit={add} className="mt-3 grid gap-2 sm:grid-cols-[1fr_150px_140px]">
        <input name="title" required maxLength={120} placeholder="e.g. Grand opening weekend: 20% off" className={field} />
        <input name="date" type="date" required className={field} />
        <input name="time" maxLength={40} placeholder="10am–4pm" className={field} />
        <textarea name="description" maxLength={500} rows={2} placeholder="A few words (optional)" className={`${field} sm:col-span-3`} />
        <button disabled={busy} className="rounded-full bg-gray-900 px-5 py-2 text-[14px] font-bold text-white disabled:opacity-60 sm:col-span-3 sm:justify-self-start">{busy ? "Posting…" : "Post event"}</button>
      </form>
      {msg && <p className={`mt-2 rounded p-2 text-[14px] font-semibold ${msg.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>{msg.t}</p>}
    </div>
  );
}
