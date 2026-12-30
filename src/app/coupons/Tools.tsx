"use client";

import { useState } from "react";
import { check, type Result } from "@/lib/deals/fake";
import { WHO, YEAR_ROUND } from "@/lib/deals/yearround";

const HEAD: Record<Result["level"], string> = { known: "This matches a known fake", strong: "Strong warning signs. Do not tap the link", some: "Be careful with this one", none: "No warning sign in the text" };
const EXAMPLE = "Walmart is giving everyone a $250 coupon for its anniversary! Share with 5 friends, then get yours here: walmart-gift250.shop. Hurry, only 38 left";

/** The reader pastes a message and sees what is wrong with it. The text stays in the browser. */
export function FakeCheck() {
  const [text, setText] = useState(""), [r, setR] = useState<Result | null>(null);
  const run = (t: string) => { setText(t); setR(t.trim().length > 7 ? check(t) : null); };
  return (
    <div className="fd-calc cp-check">
      <form onSubmit={(e) => { e.preventDefault(); run(text); }}>
        <label htmlFor="cp-text">Paste the coupon, post or text message</label>
        <textarea id="cp-text" rows={4} maxLength={4000} value={text} onChange={(e) => { setText(e.target.value); setR(null); }} placeholder="Include the link if there is one. Do not open it." />
        <button type="submit" className="wi-btn">Check it</button>
        <button type="button" className="cp-try" onClick={() => run(EXAMPLE)}>Try an example</button>
      </form>
      <div className={`fd-out ${r ? `cp-${r.level}` : ""}`} aria-live="polite">
        {!r ? <><b>Is that coupon a scam?</b><p>The warning signs appear here. Your text stays on your device.</p></> : <>
          <b>{HEAD[r.level]}</b>
          {r.fake && <p>{r.fake.what}. {r.fake.said} <a href={r.fake.href} target="_blank" rel="nofollow noopener">{r.fake.src}, {r.fake.when}</a></p>}
          {r.signs.length > 0 && <ul>{r.signs.slice(0, 5).map((s) => <li key={s}>{s}</li>)}</ul>}
          <p>{r.level === "none" ? "That does not prove the coupon is real. " : ""}{r.site ? `Open ${r.site} yourself and look for the offer there.` : "Look for the offer on the store’s own site or app, not through the link."}</p>
        </>}
      </div>
    </div>
  );
}

/** Year-round discounts, filtered by who the reader is. */
export function YearRound() {
  const [who, setWho] = useState<string | null>(null);
  const show = who ? YEAR_ROUND.filter((x) => x.who.includes(who as (typeof WHO)[number]) || x.who.includes("Everyone")) : YEAR_ROUND;
  return (
    <>
      <div className="fd-areas" role="group" aria-label="Who the discount is for">{WHO.slice(1).map((w) => <button key={w} type="button" aria-pressed={who === w} onClick={() => setWho(who === w ? null : w)}>{w}</button>)}</div>
      <ul className="cp-year">{show.map((x) => (
        <li key={x.name}><strong>{x.big}</strong><div><h3>{x.name}</h3><p>{x.what} {x.how}</p></div><a href={x.href} target="_blank" rel="nofollow noopener">See it on {x.site}</a></li>
      ))}</ul>
    </>
  );
}
