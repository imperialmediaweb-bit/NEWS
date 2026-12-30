"use client";

import { useState } from "react";
import { usd } from "@/lib/deals/calc";
import { total, type Offer } from "@/lib/deals/game";

const TYPES: Array<[Offer["type"], string, string | null]> = [["pct", "Percent off", "Percent"], ["off", "Dollars off the total", "Dollars"], ["free", "Buy some, get one free", "Buy how many"], ["half", "Second one half price", null]];
const num = (s: string) => Math.max(0, parseFloat(s.replace(",", ".")) || 0);

/** Type two offers, see which one costs less. */
export default function Checker() {
  const [price, setPrice] = useState("20"), [qty, setQty] = useState("3");
  const [o, setO] = useState<Array<{ type: Offer["type"]; n: string }>>([{ type: "free", n: "2" }, { type: "pct", n: "30" }]);
  const p = num(price), q = Math.min(99, Math.floor(num(qty))), full = p * q;
  const t = o.map((x) => Math.round(100 * total(p, q, { type: x.type, n: num(x.n) })) / 100);
  const best = t[0] < t[1] ? 0 : 1, same = Math.abs(t[0] - t[1]) < 0.005, ok = p > 0 && q > 0;
  const off = (x: number) => Math.round(1000 * (1 - x / full)) / 10;
  const set = (i: number, d: Partial<{ type: Offer["type"]; n: string }>) => setO((s) => s.map((x, k) => (k === i ? { ...x, ...d } : x)));
  return (
    <div className="fd-calc wi-check">
      <form onSubmit={(e) => e.preventDefault()}>
        <div className="wi-row"><label>Price of one<input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} /></label><label>How many<input inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} /></label></div>
        {o.map((x, i) => { const ty = TYPES.find(([k]) => k === x.type)!; return (
          <fieldset key={i}><legend>Offer {i ? "B" : "A"}</legend><div className="wi-row">
            <label>Type<select value={x.type} onChange={(e) => { const type = e.target.value as Offer["type"]; set(i, { type, n: type === "free" ? "2" : type === "off" ? "10" : "30" }); }}>{TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            {ty[2] && <label>{ty[2]}<input inputMode="decimal" value={x.n} onChange={(e) => set(i, { n: e.target.value })} /></label>}
          </div></fieldset>); })}
      </form>
      <div className="fd-out" aria-live="polite">
        {!ok ? <><b>Type a price and a number</b><p>The answer appears here.</p></> : <>
          <b>{same ? "Both cost the same" : `Offer ${best ? "B" : "A"} costs less`}</b>
          <p>Offer A comes to {usd(t[0])}, {off(t[0])}% off. Offer B comes to {usd(t[1])}, {off(t[1])}% off. Full price is {usd(Math.round(full * 100) / 100)}.</p>
        </>}
      </div>
    </div>
  );
}
