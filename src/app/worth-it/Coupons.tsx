"use client";

import { useState } from "react";
import Votes from "../deals/Votes";

export type Card = { id: string; group: string; seller: string; title: string; code: string | null; href: string; rel: string; ends: string | null; votes: { worked: number; failed: number; last: string | null } | null };

/** The coupon of the day under a scratch cover, then every live coupon, filtered by what is on the reader's list. */
export function Today({ c }: { c: Card }) {
  const [open, setOpen] = useState(false), [p, setP] = useState(0);
  const rub = () => setP((x) => { if (x > 14) setOpen(true); return x + 1; });
  return (
    <div className="wi-scratch">
      <div aria-hidden={!open} className={open ? "" : "shut"}><b>{c.seller}</b><h3>{c.title}</h3>{c.code && <code>{c.code}</code>}{c.ends && <p>Ends {c.ends}</p>}{open && <a className="wi-btn" href={c.href} rel={c.rel} target="_blank" data-track="partner_offer">Use this coupon</a>}</div>
      {!open && <button type="button" onClick={() => setOpen(true)} onPointerMove={rub} style={{ opacity: Math.max(0.25, 1 - p / 20) }}>Scratch or tap to see today&rsquo;s coupon</button>}
    </div>
  );
}

export default function Coupons({ cards }: { cards: Card[] }) {
  const groups = Array.from(new Set(cards.map((c) => c.group))), [on, setOn] = useState<string[]>([]);
  const show = on.length ? cards.filter((c) => on.includes(c.group)) : cards;
  return (
    <>
      {groups.length > 1 && <div className="fd-areas" role="group" aria-label="What is on your list">{groups.map((g) => <button key={g} type="button" aria-pressed={on.includes(g)} onClick={() => setOn((x) => (x.includes(g) ? x.filter((y) => y !== g) : [...x, g]))}>{g}</button>)}</div>}
      <div className="fd-group"><ul>{show.map((c) => (
        <li key={c.id}><div><b>{c.seller}</b><p>{c.title}</p>{c.ends && <small>Ends {c.ends}</small>}{c.votes && <Votes id={c.id} {...c.votes} />}</div>
          <div className="fd-go">{c.code && <code>{c.code}</code>}<a href={c.href} rel={c.rel} target={c.rel ? "_blank" : undefined} data-track="partner_offer">Use this offer</a></div></li>
      ))}</ul></div>
    </>
  );
}

export function Wish({ stores, votes }: { stores: string[]; votes: Record<string, number> }) {
  const [mine, setMine] = useState<string[]>([]);
  const send = (store: string) => { if (mine.includes(store)) return; setMine([...mine, store]); fetch("/api/coupon-wish", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ store }) }).catch(() => {}); };
  return <div className="fd-areas">{stores.map((s) => { const n = (votes[s] || 0) + (mine.includes(s) ? 1 : 0); return <button key={s} type="button" aria-pressed={mine.includes(s)} onClick={() => send(s)}>{s}{n > 0 && ` (${n})`}</button>; })}</div>;
}
