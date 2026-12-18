"use client";

import { useState } from "react";

/** End of the owner dashboard: "What would help your business?" — owners tell us which tool to build next. */
export default function OwnerIdeas({ token, businessId, acc }: { token?: string; businessId?: number; acc: string }) {
  const [who, setWho] = useState({ email: "", business: "" });
  const [idea, setIdea] = useState("");
  const [state, setState] = useState<"" | "busy" | "sent" | string>("");
  const chips = ["Online payments / deposits", "Text message reminders", "A loyalty card", "Gift cards", "Staff scheduling", "Invoices and quotes", "More reviews on Google"];
  async function send() {
    setState("busy");
    const r = await fetch("/api/directory/owner-idea", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(token ? { token, business_id: businessId, idea } : { idea, ...who }) }).then((x) => x.json()).catch(() => null);
    setState(r?.ok ? "sent" : r?.error || "Could not send. Please try again.");
  }
  return (
    <section className="mt-6 rounded-xl border-2 border-dashed bg-white p-5" style={{ borderColor: acc }}>
      <p className="text-[18px] font-black">💡 What would help your business?</p>
      <p className="mt-1 text-[14px] text-gray-600">Tell us the tool you wish you had. We build the ones owners ask for most, and you&apos;ll be the first to try it.</p>
      {state === "sent" ? <p className="mt-3 text-[15px] font-bold text-emerald-700">✓ Thank you! We read every idea.</p> : (<>
        <div className="mt-3 flex flex-wrap gap-2">{chips.map((c) => <button key={c} type="button" onClick={() => setIdea(idea ? `${idea}, ${c}` : c)} className="rounded-full border border-gray-300 px-3 py-1 text-[13px] font-semibold hover:border-gray-900">+ {c}</button>)}</div>
        <textarea value={idea} onChange={(e) => setIdea(e.target.value)} rows={3} maxLength={1500} placeholder="For example: I lose customers who call after hours; I need…" className="mt-3 w-full rounded-lg border border-gray-300 px-3 py-2 text-[15px]" />
        {!token && <div className="mt-2 grid gap-2 sm:grid-cols-2"><input value={who.business} onChange={(e) => setWho({ ...who, business: e.target.value })} placeholder="Your business (optional)" maxLength={160} className="rounded-lg border border-gray-300 px-3 py-2 text-[15px]" /><input type="email" value={who.email} onChange={(e) => setWho({ ...who, email: e.target.value })} placeholder="Your email" maxLength={200} className="rounded-lg border border-gray-300 px-3 py-2 text-[15px]" /></div>}
        <button onClick={send} disabled={state === "busy" || idea.trim().length < 5} className="mt-2 rounded-full px-5 py-2 text-[14.5px] font-black text-white disabled:opacity-50" style={{ background: acc }}>Send my idea</button>
        {state && state !== "busy" && <p className="mt-2 text-[13.5px] text-red-700">{state}</p>}
      </>)}
    </section>
  );
}
