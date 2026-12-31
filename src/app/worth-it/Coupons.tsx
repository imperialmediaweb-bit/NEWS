"use client";

import { burst } from "@/components/deals/Motion";
import { useEffect, useRef, useState } from "react";
import CopyCode, { copyText } from "@/components/deals/CopyCode";
import Votes from "../deals/Votes";

export type Card = { id: string; group: string; seller: string; title: string; code: string | null; href: string; rel: string; ends: string | null; city?: string; print?: string; by?: string; votes: { worked: number; failed: number; last: string | null } | null };

/** The coupon of the day under silver foil: scratch it with a finger or the mouse, or press the button. */
export function Today({ c }: { c: Card }) {
  const [open, setOpen] = useState(false), ref = useRef<HTMLCanvasElement>(null), n = useRef(0), last = useRef<[number, number] | null>(null);
  useEffect(() => {
    const cv = ref.current, g = cv?.getContext("2d"); if (!cv || !g) return;
    const w = (cv.width = cv.clientWidth), h = (cv.height = cv.clientHeight), f = g.createLinearGradient(0, 0, w, h);
    [["0", "#c9ccd1"], [".3", "#f1f2f4"], [".5", "#a9adb4"], [".75", "#e4e6e9"], ["1", "#b4b8bf"]].forEach(([k, v]) => f.addColorStop(Number(k), v)); g.fillStyle = f; g.fillRect(0, 0, w, h);
    for (let i = 0; i < w * 3; i++) { g.fillStyle = i % 2 ? "rgba(255,255,255,.35)" : "rgba(60,66,76,.16)"; g.fillRect((i * 97.3) % w, (i * 41.7) % h, 2, 1.4); }
    g.fillStyle = "#3b424d"; g.textAlign = "center"; g.font = "italic 800 34px 'Barlow Condensed', Oswald, sans-serif"; g.fillText("Scratch here", w / 2, h / 2 + 11);
  }, []);
  useEffect(() => { if (open) burst(ref.current); }, [open]);
  const rub = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cv = e.currentTarget, g = cv.getContext("2d")!, r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    g.globalCompositeOperation = "destination-out"; g.lineWidth = 46; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); g.moveTo(...(last.current || [x - 1, y])); g.lineTo(x, y); g.stroke(); last.current = [x, y];
    if (++n.current % 12) return;
    const d = g.getImageData(0, 0, cv.width, cv.height).data; let clear = 0, all = 0; for (let i = 3; i < d.length; i += 160) { all++; if (d[i] < 40) clear++; }
    if (clear / all > 0.45) setOpen(true);
  };
  return (
    <div className="wi-scratch">
      <div className="pad"><div className="in"><div><b>{c.seller}</b><h3>{c.title}</h3>{c.ends && <p>Ends {c.ends}</p>}</div><div className="under">{c.code ? <>{!open && <small>Your code</small>}{open ? <CopyCode code={c.code} href={c.href} rel={c.rel} /> : <code>{c.code}</code>}</> : <strong>No code needed</strong>}{open && c.href && <a className="wi-btn" style={{ margin: 0 }} href={c.href} rel={c.rel} target="_blank" data-track="partner_offer" onClick={() => c.code && copyText(c.code)}>Use this coupon</a>}</div></div>
      <canvas ref={ref} aria-hidden="true" className={open ? "off" : ""} onPointerMove={rub} onPointerLeave={() => { last.current = null; }} /></div>
      {!open && <button type="button" onClick={() => setOpen(true)}>Show it without scratching</button>}
    </div>
  );
}

/** The saving in the store's own words ("up to 40% off", "$10 off"), shown large on the stub; nothing when the title names none. */
const off = (t: string) => t.match(/\b(?:up to )?\d{1,2}% off\b|(?:\bup to )?\$\d{1,4} off\b|\bfree shipping\b/i)?.[0].toLowerCase();

export default function Coupons({ cards, foil }: { cards: Card[]; foil?: Card["id"] }) {
  const of = (c: Card) => c.city || c.group, groups = Array.from(new Set(cards.map(of))), [on, setOn] = useState<string[]>([]);
  const show = on.length ? cards.filter((c) => on.includes(of(c))) : cards;
  return (
    <>
      {groups.length > 1 && <div className="fd-areas" role="group" aria-label={cards[0]?.city ? "Town" : "What is on your list"}>{groups.map((g) => <button key={g} type="button" aria-pressed={on.includes(g)} onClick={() => setOn((x) => (x.includes(g) ? x.filter((y) => y !== g) : [...x, g]))}>{g}</button>)}</div>}
      <ul className="cp-cards">{show.map((c) => (
        <li key={c.id}><div><b>{c.seller}</b><p>{c.title}</p>{c.ends && <small>Ends {c.ends}</small>}{c.by && <small className="by" style={{ display: "block" }}>{c.by}</small>}{c.votes && <Votes id={c.id} {...c.votes} />}</div>
          <div className="fd-go">{off(c.title) && <strong className="cp-off">{off(c.title)}</strong>}{c.code && (c.id === foil ? <small>The code is under the foil above</small> : <CopyCode code={c.code} href={c.rel ? c.href : undefined} rel={c.rel} />)}{c.href ? <a href={c.href} rel={c.rel} target={c.rel ? "_blank" : undefined} data-track="partner_offer" onClick={() => c.code && c.id !== foil && copyText(c.code)}>{c.print ? "See the business" : "Use this offer"}</a> : <small>Show this at the store</small>}{c.print && <a href={c.print}>Print it</a>}</div></li>
      ))}</ul>
    </>
  );
}

export function Wish({ stores, votes }: { stores: string[]; votes: Record<string, number> }) {
  const [mine, setMine] = useState<string[]>([]);
  const send = (store: string) => { if (mine.includes(store)) return; setMine([...mine, store]); fetch("/api/coupon-wish", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ store }) }).catch(() => {}); };
  return <div className="fd-areas">{stores.map((s) => { const n = (votes[s] || 0) + (mine.includes(s) ? 1 : 0); return <button key={s} type="button" aria-pressed={mine.includes(s)} onClick={() => send(s)}>{s}{n > 0 && ` (${n})`}</button>; })}</div>;
}
