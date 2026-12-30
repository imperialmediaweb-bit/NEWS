"use client";

import { useEffect, useState } from "react";
import type { Snipper } from "@/lib/squad";

const Rosette = ({ n, open }: { n: number; open?: boolean }) => <span className={`sq-ros ${n < 4 ? `r${n}` : ""} ${open ? "open" : ""}`} aria-hidden="true"><i /><i /><b>{n}</b></span>;

/** The wall of rosettes: this state or all papers. Places nobody has yet are shown as open, never filled with made-up names. */
export function Board({ state, here, all }: { state: string; here: Snipper[]; all: Snipper[] }) {
  const [us, setUs] = useState(false), rows = us ? all : here, spots = Math.max(5, Math.min(10, rows.length));
  return (
    <>
      <div className="fd-areas" role="group" aria-label="Which board">{[[false, state], [true, "All of America"]].map(([v, t]) => <button key={String(t)} type="button" aria-pressed={us === v} onClick={() => setUs(v as boolean)}>{t}</button>)}</div>
      <ol className="sq-board">{Array.from({ length: spots }, (_, i) => { const r = rows[i]; return (
        <li key={`${us}${i}`} style={{ animationDelay: `${i * 60}ms` }}><Rosette n={i + 1} open={!r} />{r ? <><h3>{r.nick}</h3><p><b>{r.points}</b> points</p><small>{r.live} {r.live === 1 ? "coupon" : "coupons"}{us && r.state ? `, ${r.state}` : r.city ? `, ${r.city}` : ""}</small></> : <p>Open place</p>}</li>); })}</ol>
    </>
  );
}

type Mine = { nick: string; banned: boolean; points: number; coupons: Array<{ id: number; store: string; title: string; status: string; reason: string | null; worked: number }> };
const SAYS: Record<string, string> = { review: "Being checked", live: "Live", ended: "Ended", rejected: "Not shown" };

/** The reader's own coupons. The key comes with the link in their email (after #, so it never reaches a server log) and stays in this browser. */
export function MyCoupons() {
  const [m, setM] = useState<Mine | null>(null);
  useEffect(() => {
    let t = location.hash.match(/^#me=([a-f0-9]{40})$/)?.[1] || "";
    try { if (t) { localStorage.setItem("snip-squad", t); history.replaceState(null, "", location.pathname); } else t = localStorage.getItem("snip-squad") || ""; } catch { /* a blocked storage: the panel shows only from the email link */ }
    if (t) fetch("/api/squad", { headers: { "x-squad": t } }).then((r) => (r.ok ? r.json() : null)).then(setM).catch(() => {});
  }, []);
  if (!m) return null;
  return (
    <section className="fd-w sq-mine"><div>
      <h2>Hello, {m.nick}</h2>
      {m.banned ? <p>This account is closed because of a fake coupon.</p> : <p><b>{m.points}</b> points so far. {m.coupons.some((c) => c.status === "review") && "An editor is checking your coupon. Come back to this page to see the answer."}</p>}
      <ul>{m.coupons.map((c) => <li key={c.id} className={c.status}><span>{SAYS[c.status] || c.status}</span><b>{c.store}</b> {c.title}{c.worked > 0 && `. Worked for ${c.worked} ${c.worked === 1 ? "reader" : "readers"}`}{c.reason && <small>{c.reason}</small>}</li>)}</ul>
    </div></section>
  );
}
