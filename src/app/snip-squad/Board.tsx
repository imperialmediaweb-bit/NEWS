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
  const [m, setM] = useState<Mine | null>(null), [email, setEmail] = useState(""), [say, setSay] = useState(""), [busy, setBusy] = useState(false), [sent, setSent] = useState(false);
  useEffect(() => {
    let t = location.hash.match(/^#me=([a-f0-9]{40})$/)?.[1] || "";
    try { if (t) { localStorage.setItem("snip-squad", t); history.replaceState(null, "", location.pathname); } else t = localStorage.getItem("snip-squad") || ""; } catch { /* a blocked storage: the panel shows only from the email link */ }
    if (new URLSearchParams(location.search).get("link") === "old") setSay("That link has expired. Ask for a new one.");
    if (t) fetch("/api/squad", { headers: { "x-squad": t } }).then((r) => (r.ok ? r.json() : null)).then(setM).catch(() => {});
  }, []);
  const ask = async (e: React.FormEvent) => {
    e.preventDefault(); setSay(""); setBusy(true);
    const d = new FormData(); d.set("kind", "login"); d.set("email", email);
    try { const r = await fetch("/api/squad", { method: "POST", body: d }), j = await r.json().catch(() => ({})); if (r.ok) setSent(true); else setSay(j.error || "It did not go through. Please try again."); } catch { setSay("It did not go through. Please try again."); }
    setBusy(false);
  };
  const out = () => { try { localStorage.removeItem("snip-squad"); } catch { /* nothing was kept */ } setM(null); setSent(false); };
  if (!m) return (
    <section id="account" className="fd-w sq-mine"><div className="in">
      <div><h2>Your account</h2><p>See your points and what happened to your coupons. Your first coupon opens the account, and there is no password.</p></div>
      {sent ? <p role="status"><b>Check your email.</b> If {email} has an account, a sign-in link is on its way. It works for one hour.</p> : (
        <form onSubmit={ask}><label htmlFor="sq-in">Email you used for your coupon</label><div><input id="sq-in" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={200} autoComplete="email" /><button className="wi-btn" disabled={busy}>{busy ? "Sending" : "Email me a link"}</button></div>{say && <p role="alert">{say}</p>}</form>)}
    </div></section>
  );
  return (
    <section id="account" className="fd-w sq-mine"><div>
      <h2>Hello, {m.nick}</h2>
      {m.banned ? <p>This account is closed because of a fake coupon.</p> : <p><b>{m.points}</b> points so far. {m.coupons.some((c) => c.status === "review") && "An editor is checking your coupon. Come back to this page to see the answer."}</p>}
      <ul>{m.coupons.map((c) => <li key={c.id} className={c.status}><span>{SAYS[c.status] || c.status}</span><b>{c.store}</b> {c.title}{c.worked > 0 && `. Worked for ${c.worked} ${c.worked === 1 ? "reader" : "readers"}`}{c.reason && <small>{c.reason}</small>}</li>)}</ul>
      <button type="button" className="out" onClick={out}>Sign out</button>
    </div></section>
  );
}
