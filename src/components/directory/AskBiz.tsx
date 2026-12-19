"use client";

import { useState } from "react";

/** "Ask AI about this business": a small chat answered only from the listing and its reviews. */
export default function AskBiz({ slug, name, acc, hasHours, hasReviews, canMessage = false }: { slug: string; name: string; acc: string; hasHours: boolean; hasReviews: boolean; canMessage?: boolean }) {
  const [q, setQ] = useState("");
  const [log, setLog] = useState<Array<{ q: string; a: string; open?: boolean }>>([]);
  const [fwd, setFwd] = useState<{ i: number; name: string; email: string; state: "" | "busy" | "sent" | string }>({ i: -1, name: "", email: "", state: "" });
  async function forward(i: number) {
    setFwd((f) => ({ ...f, state: "busy" }));
    const r = await fetch("/api/directory/message", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, name: fwd.name, email: fwd.email, message: `Question from a reader (asked the AI assistant on your listing, which couldn't answer it): ${log[i].q}` }) }).then((x) => x.json()).catch(() => null);
    setFwd((f) => ({ ...f, state: r?.ok ? "sent" : r?.error || "Could not send. Please try again." }));
  }
  const [busy, setBusy] = useState(false);
  const chips = [hasHours ? "Are they open on Sunday?" : "What are their hours?", "Where are they located?", "How can I contact them?", hasReviews ? "What do readers say?" : "Do they have reviews?"];
  async function ask(question: string) {
    const text = question.trim(); if (!text || busy) return;
    setBusy(true); setQ("");
    const r = await fetch("/api/directory/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, q: text }) }).then((x) => x.json()).catch(() => null);
    setLog((l) => [...l, { q: text, a: r?.answer || r?.error || "Something went wrong. Please try again.", open: !!r?.unanswered }]);
    setBusy(false);
  }
  return (
    <section id="ask" className="ask-biz relative mt-8 flex scroll-mt-24 flex-col overflow-hidden rounded-2xl p-[2px]" style={{ background: `linear-gradient(120deg, ${acc}, #7c3aed, #0ea5e9)` }}>
      <div className="flex flex-1 flex-col rounded-[14px] bg-white p-5 md:p-6">
        <h2 className="pf-display flex items-center gap-2 text-[24px] font-black leading-tight"><span className="ask-spark" aria-hidden>✨</span> Ask AI about {name}</h2>
        <p className="mt-1 text-[13px] text-gray-500">Answers come only from this listing and verified reader reviews. Nothing is made up.</p>
        {log.length === 0 && !busy && (
          <div className="mt-4 flex min-h-[120px] flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-gray-200 bg-gray-50/60 px-6 py-6 text-center">
            <p className="text-[14.5px] font-bold text-gray-800">Hours, services, contact details, what readers say</p>
            <p className="mt-1 max-w-[340px] text-[13px] text-gray-500">Pick a question below or type your own. You get an answer in a few seconds.</p>
          </div>
        )}
        {log.length > 0 && (
          <div className="mt-4 flex-1 space-y-3">
            {log.map((x, i) => (
              <div key={i} className="space-y-1.5">
                <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm px-3.5 py-2 text-[14.5px] text-white" style={{ background: acc }}>{x.q}</p>
                <p className="w-fit max-w-[90%] rounded-2xl rounded-bl-sm bg-gray-100 px-3.5 py-2 text-[14.5px] text-gray-800">{x.a}</p>
                {x.open && canMessage && (fwd.i === i && fwd.state === "sent" ? <p className="text-[13.5px] font-bold text-emerald-700">✓ Sent. The owner will reply to your email.</p> : fwd.i === i ? (
                  <form onSubmit={(e) => { e.preventDefault(); forward(i); }} className="flex flex-wrap gap-2 rounded-xl border border-gray-200 p-2.5">
                    <input required value={fwd.name} onChange={(e) => setFwd({ ...fwd, name: e.target.value })} placeholder="Your name" maxLength={100} className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-[14px]" />
                    <input required type="email" value={fwd.email} onChange={(e) => setFwd({ ...fwd, email: e.target.value })} placeholder="Your email" maxLength={200} className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-[14px]" />
                    <button disabled={fwd.state === "busy"} className="rounded-lg px-4 py-2 text-[14px] font-black text-white disabled:opacity-50" style={{ background: acc }}>Send to owner</button>
                    {fwd.state && fwd.state !== "busy" && <p className="w-full text-[13px] text-red-700">{fwd.state}</p>}
                  </form>
                ) : <button type="button" onClick={() => setFwd({ i, name: fwd.name, email: fwd.email, state: "" })} className="text-[13.5px] font-bold underline" style={{ color: acc }}>Ask the owner directly — free ›</button>)}
              </div>
            ))}
          </div>
        )}
        {busy && <p className="mt-3 flex gap-1 text-gray-400" aria-label="Thinking"><span className="ask-dot">●</span><span className="ask-dot [animation-delay:.15s]">●</span><span className="ask-dot [animation-delay:.3s]">●</span></p>}
        <div className="mt-auto flex flex-wrap gap-2 pt-4">
          {chips.map((c) => <button key={c} type="button" onClick={() => ask(c)} disabled={busy} className="rounded-full border border-gray-200 bg-gray-50 px-3 py-1.5 text-[13px] font-semibold hover:border-gray-400 disabled:opacity-50">{c}</button>)}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); ask(q); }} className="mt-3 flex gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={300} placeholder={`Ask anything about ${name}…`} className="min-w-0 flex-1 rounded-full border border-gray-300 px-4 py-2.5 text-[15px] focus:border-gray-900 focus:outline-none" aria-label="Your question" />
          <button disabled={busy || q.trim().length < 3} className="rounded-full px-5 py-2.5 text-[14px] font-black text-white disabled:opacity-50" style={{ background: acc }}>Ask</button>
        </form>
      </div>
      <style dangerouslySetInnerHTML={{ __html: `.ask-spark{display:inline-block;animation:askSpin 3s ease-in-out infinite}@keyframes askSpin{50%{transform:rotate(18deg) scale(1.15)}}.ask-dot{animation:askDot 1s ease-in-out infinite}@keyframes askDot{50%{opacity:.2}}@media (prefers-reduced-motion:reduce){.ask-spark,.ask-dot{animation:none}}` }} />
    </section>
  );
}
