"use client";

import { useState } from "react";

type Biz = { name: string; href: string; kind: string; address: string | null; phone: string | null; featured: boolean };
type Turn = { q: string; a: string; biz: Biz[] };

export default function AskCity({ city, name, chips }: { city: string; name: string; chips: string[] }) {
  const [q, setQ] = useState(""), [log, setLog] = useState<Turn[]>([]), [busy, setBusy] = useState(false);
  async function ask(text: string) {
    const t = text.trim(); if (t.length < 3 || busy) return;
    setBusy(true); setQ("");
    const r = await fetch("/api/city-guide", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "ask", city, q: t }) }).then((x) => x.json()).catch(() => null);
    setLog((l) => [...l, { q: t, a: r?.answer || r?.error || "No connection. Check your internet and try again.", biz: r?.businesses || [] }]);
    setBusy(false);
  }
  return (
    <div className="cg-ask">
      <div aria-live="polite">
        {log.map((x, i) => (
          <div key={i} className="cg-turn">
            <p className="cg-q">{x.q}</p>
            <p className="cg-a">{x.a}</p>
            {x.biz.map((b) => <a key={b.href} href={b.href} className="cg-biz"><b>{b.name}</b>{b.featured && <em className="cg-feat">★ Featured</em>}<span>{[b.kind, b.address, b.phone].filter(Boolean).join(", ")}</span></a>)}
          </div>
        ))}
        {busy && <p className="cg-a">Looking it up…</p>}
      </div>
      {log.length === 0 && <div className="cg-chips">{chips.map((c) => <button key={c} type="button" onClick={() => ask(c)} disabled={busy}>{c}</button>)}</div>}
      <form onSubmit={(e) => { e.preventDefault(); ask(q); }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={300} aria-label={`Ask about ${name}`} placeholder={`Ask anything about ${name}, in any language`} />
        <button disabled={busy || q.trim().length < 3}>Ask</button>
      </form>
    </div>
  );
}
