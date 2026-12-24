"use client";
import { useState } from "react";

/** "Ask {business} a question": sent to the owner; shown on the page once answered. */
export default function AskQuestion({ businessId, name, acc, hasOwner }: { businessId: number; name: string; acc: string; hasOwner: boolean }) {
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true);
    const f = Object.fromEntries(new FormData(e.currentTarget));
    const r = await fetch("/api/directory/question", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, business_id: businessId }) }).then(async (x) => ({ ok: x.ok, j: await x.json() })).catch(() => null);
    setBusy(false);
    if (r?.ok) { setMsg({ ok: true, t: r.j.owner ? `Sent to ${name}. Their answer will appear here and you'll see it next time you visit.` : "Thanks! We'll pass it on as soon as the owner confirms this listing." }); e.currentTarget?.reset?.(); }
    else setMsg({ ok: false, t: r?.j?.error || "Something went wrong, please try again." });
  }
  const field = "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-[15px] focus:border-gray-900 focus:outline-none";
  return (
    <form onSubmit={send} className="space-y-2.5">
      <textarea name="question" required minLength={10} maxLength={300} rows={3} placeholder={`e.g. Do you work on Saturdays? Do you take cards?`} className={field} aria-label="Your question" />
      <div className="grid gap-2.5 sm:grid-cols-2">
        <input name="name" required maxLength={80} placeholder="Your first name" className={field} aria-label="Your name" />
        <input name="email" type="email" required maxLength={200} placeholder="Email (not shown)" className={field} aria-label="Your email" />
      </div>
      <input name="company_url" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <button disabled={busy} className="rounded-full px-5 py-2.5 text-[15px] font-black text-white disabled:opacity-60" style={{ background: acc }}>{busy ? "Sending…" : "Ask the business"}</button>
      {!hasOwner && <p className="text-[13px] text-gray-500">This listing isn&apos;t confirmed by its owner yet, so answers may take longer.</p>}
      {msg && <p className={`rounded p-3 text-[14.5px] font-semibold ${msg.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>{msg.t}</p>}
    </form>
  );
}
