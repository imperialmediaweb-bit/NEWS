"use client";

import { burst } from "@/components/deals/Motion";
import { useEffect, useState } from "react";
import { Countdown, Streak, useStreak } from "@/components/deals/Fx";
import { FAKES, check, type Result } from "@/lib/deals/fake";
import { WHO, YEAR_ROUND } from "@/lib/deals/yearround";

const HEAD: Record<Result["level"], string> = { known: "This matches a known fake", strong: "Strong warning signs. Do not tap the link", some: "Be careful with this one", none: "No warning sign in the text" };
const EXAMPLE = "Walmart is giving everyone a $250 coupon for its anniversary! Share with 5 friends, then get yours here: walmart-gift250.shop. Hurry, only 38 left";

/** The reader pastes a message and sees what is wrong with it. The text stays in the browser. */
export function FakeCheck() {
  const [text, setText] = useState(""), [r, setR] = useState<Result | null>(null);
  const run = (t: string) => { setText(t); setR(t.trim().length > 7 ? check(t) : null); };
  return (
    <div className="cp-check">
      <form onSubmit={(e) => { e.preventDefault(); run(text); }}>
        <label htmlFor="cp-text">Paste the coupon, post or text message</label>
        <textarea id="cp-text" rows={2} maxLength={4000} value={text} onChange={(e) => { setText(e.target.value); setR(null); }} placeholder="Include the link if there is one. Do not open it." />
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
      <button type="button" className="cp-print" onClick={() => { const h = document.documentElement; h.classList.add("cp-printing"); print(); h.classList.remove("cp-printing"); }}>Print this list</button>
      <ul className="cp-tags">{show.map((x) => (
        <li key={x.name}><strong>{x.big}</strong><h3>{x.name}</h3><p>{x.what} {x.how}</p><a href={x.href} target="_blank" rel="nofollow noopener">See it on {x.site}</a></li>
      ))}</ul>
    </>
  );
}

const DECK = [
  ...FAKES.map((f) => ({ who: f.who, what: f.what, real: false, why: f.said, src: f.src, href: f.href })),
  ...YEAR_ROUND.filter((x) => x.big !== "Lower prices").map((x) => ({ who: x.name, what: `${x.big}. ${x.what} ${x.how}`, real: true, why: "The offer is on the official page.", src: x.site, href: x.href })),
];

/** Five offers a day: real or fake? Every answer shows its source. */
export function RealOrFake({ date, tz }: { date: string; tz: string }) {
  const n = Math.floor(Date.parse(date) / 86400000), at = (k: number, from: typeof DECK) => from[(n * 2 + k) % from.length];
  const fakes = DECK.filter((x) => !x.real), reals = DECK.filter((x) => x.real);
  const base = n % 2 ? [at(0, fakes), at(0, reals), at(5, reals), at(1, fakes), at(9, reals)] : [at(0, reals), at(0, fakes), at(1, fakes), at(5, reals), at(2, fakes)];
  const [i, setI] = useState(0), [ans, setAns] = useState<boolean[]>([]);
  const streak = useStreak("real-or-fake", date);
  const c = base[i], done = i >= base.length, answered = ans.length > i, right = ans.filter((a, k) => a === base[k].real).length;
  useEffect(() => { if (done && right > 2) burst(document.querySelector(".cp-game")); }, [done, right]);
  return (
    <div className="wi-game cp-game">
      <ol className="wi-dots" aria-label={`Offer ${Math.min(i + 1, base.length)} of ${base.length}`}>{base.map((b, k) => <li key={b.who + k} className={k < ans.length ? (ans[k] === b.real ? "yes" : "no") : k === i ? "now" : ""} />)}</ol>
      {done ? <div aria-live="polite"><h3>You got {right} of {base.length} right</h3><p>{right === base.length ? "Nothing gets past you. " : ""}Five other offers are here tomorrow. Know someone who shares these posts? Send them this page.</p><button type="button" className="wi-btn" onClick={() => { setI(0); setAns([]); }}>Play again</button><p className="cp-next">Next five offers in</p><Countdown tz={tz} /></div> : <>
        <p className="wi-kind">{c.who}</p><h3>{c.what}</h3>
        <div className="cp-push">{[true, false].map((v) => <button key={String(v)} type="button" disabled={answered} className={`${v ? "real" : "fake"} ${!answered ? "" : v === c.real ? "yes" : ans[i] === v ? "no" : "off"}`} onClick={() => setAns([...ans, v])}>{v ? "Real" : "Fake"}</button>)}</div>
        <div className="wi-why" aria-live="polite">{answered && <><p><b>{ans[i] === c.real ? "Right." : "Not this time."}</b> {c.real ? "It is real." : "It is fake."} {c.why} <a href={c.href} target="_blank" rel="nofollow noopener">Source: {c.src}</a></p><button type="button" className="wi-btn" onClick={() => { setI(i + 1); if (i + 1 === base.length) streak.add(); }}>{i + 1 < base.length ? "Next offer" : "See my score"}</button></>}</div>
      </>}
      <Streak n={streak.n} today={streak.today} />
    </div>
  );
}
