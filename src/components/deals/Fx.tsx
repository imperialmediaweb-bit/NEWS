"use client";

import { burst } from "./Motion";
import { useEffect, useRef, useState } from "react";

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** What the reader sees on the fake coupon, and what the lamp shows in the same place. */
const ROWS: Array<[string, string, string]> = [
  ["big", "$250 gift card", "Far too much money"], ["", "Free for every family this week", "Free for everyone? No"], ["", "Share with 5 friends to claim", "It makes you share it"],
  ["", "store-gift250.shop", "Not the store’s address"], ["", "Pay $4.95 shipping. Only 38 left!", "It wants your card number"],
];

/** A fake coupon under an ultraviolet lamp that follows the finger or the mouse. Each warning sign counts once it is lit. */
export function Lamp() {
  const box = useRef<HTMLDivElement>(null), [found, setFound] = useState<number[]>([]), [all, setAll] = useState(false), used = useRef(false);
  const put = (x: number, y: number, count: boolean) => {
    const el = box.current; if (!el) return;
    el.style.setProperty("--x", `${x}px`); el.style.setProperty("--y", `${y}px`);
    if (!count) return;
    const top = el.getBoundingClientRect().top;
    el.querySelectorAll<HTMLElement>(".base>*").forEach((row, i) => { const r = row.getBoundingClientRect(), mid = r.top - top + r.height / 2; if (Math.abs(mid - y) < 24 && x > 20 && x < el.clientWidth * 0.86) setFound((f) => (f.includes(i) ? f : [...f, i])); });
  };
  useEffect(() => {
    const el = box.current; if (!el || calm()) return;
    // one slow pass on arrival shows what the lamp does
    let id = 0; const t0 = performance.now();
    const step = (t: number) => { const k = (t - t0) / 5200; if (used.current || k > 1) return; put(el.clientWidth * (0.32 + 0.3 * Math.sin(k * 9)), el.clientHeight * (0.12 + 0.72 * k), false); id = requestAnimationFrame(step); };
    id = requestAnimationFrame(step); return () => cancelAnimationFrame(id);
  }, []);
  const move = (e: React.PointerEvent) => { used.current = true; const r = box.current!.getBoundingClientRect(); put(e.clientX - r.left, e.clientY - r.top, true); };
  const done = all || found.length === ROWS.length, won = found.length === ROWS.length;
  useEffect(() => { if (won) burst(box.current); }, [won]);
  return (
    <div className="cp-lamp">
      <div ref={box} className={`cp-bill ${done ? "lit" : ""}`} onPointerMove={move} onPointerDown={move}>
        <div className="base">{ROWS.map(([c, a]) => <p key={a} className={c}>{a}</p>)}</div>
        <div className="uv" aria-hidden="true">{ROWS.map(([c, , b]) => <p key={b} className={c}>{b}</p>)}</div>
        <span className="halo" aria-hidden="true" />
      </div>
      <p className="cp-count" aria-live="polite">{done ? <>All five warning signs: {ROWS.map(([, , b]) => b.toLowerCase()).join(", ")}. Now check yours.</> : <><b>{found.length} of 5</b> warning signs found. Move the lamp over the coupon. <button type="button" onClick={() => setAll(true)}>Show them all</button></>}</p>
    </div>
  );
}

const day0 = (d: string) => new Date(Date.parse(`${d}T12:00:00Z`) - 86400000).toISOString().slice(0, 10);
/** Days in a row, kept only in the reader's browser. */
export function useStreak(key: string, date: string) {
  const [s, setS] = useState<{ n: number; today: boolean }>({ n: 0, today: false });
  useEffect(() => { try { const x = JSON.parse(localStorage.getItem(key) || "null"); if (x?.date === date) setS({ n: x.streak, today: true }); else if (x?.date === day0(date)) setS({ n: x.streak, today: false }); } catch { /* a blocked storage only loses the streak */ } }, [key, date]);
  const add = (extra: object = {}) => { const n = s.today ? s.n : s.n + 1; setS({ n, today: true }); try { localStorage.setItem(key, JSON.stringify({ ...extra, date, streak: n })); } catch { /* same */ } return n; };
  return { ...s, add };
}

export function Streak({ n, today }: { n: number; today: boolean }) {
  const on = n === 0 ? 0 : ((n - 1) % 7) + 1;
  return (
    <div className="cp-streak">
      <p><b>{n === 0 ? "Start your streak" : `${n} ${n === 1 ? "day" : "days"} in a row`}</b> {today ? "Come back tomorrow for the next stamp." : n ? "Play today to keep it." : "Finish today’s five and get the first stamp."}</p>
      <ol aria-hidden="true">{Array.from({ length: 7 }, (_, i) => <li key={i} className={i < on ? "on" : ""}><svg viewBox="0 0 24 24" width="22" height="22"><path d="m6 12.5 4 4 8-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg></li>)}</ol>
    </div>
  );
}

/** Time left until midnight on the paper's clock, when the new set arrives. */
export function Countdown({ tz }: { tz: string }) {
  const [t, setT] = useState<number[] | null>(null);
  useEffect(() => {
    const run = () => { const [h, m, s] = new Date().toLocaleTimeString("en-GB", { timeZone: tz }).split(":").map(Number), left = 86400 - (h * 3600 + m * 60 + s); setT([Math.floor(left / 3600), Math.floor(left / 60) % 60, left % 60]); };
    run(); const id = setInterval(run, 1000); return () => clearInterval(id);
  }, [tz]);
  return <div className="cp-clock" role="timer" aria-label="Time until the next set">{["hours", "minutes", "seconds"].map((l, i) => <div key={l}><b>{t ? String(t[i]).padStart(2, "0") : "--"}</b><span>{l}</span></div>)}</div>;
}

/** Sign-up for the paper's morning email, which links to the coupon page. Same double opt-in as everywhere on the site. */
export function Signup({ title, text }: { title: string; text: string }) {
  const [s, setS] = useState<"idle" | "sending" | "sent" | "error">("idle"), [msg, setMsg] = useState("");
  const send = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const f = new FormData(e.currentTarget); setS("sending"); setMsg("");
    try {
      const r = await fetch("/api/newsletter/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: f.get("email"), website: f.get("website") }) }), j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "It did not go through. Please try again.");
      setS("sent"); setMsg(j.already ? "You already get it." : "Check your inbox and tap the link to confirm.");
    } catch (err) { setS("error"); setMsg(err instanceof Error ? err.message : "It did not go through. Please try again."); }
  };
  return (
    <section className="cp-sign" id="signup"><div className="fd-w">
      <div><h2>{title}</h2><p>{text}</p></div>
      {s === "sent" ? <p className="ok" role="status">{msg}</p> : <form onSubmit={send}>
        <label htmlFor="cp-mail">Your email</label>
        <div><input id="cp-mail" name="email" type="email" required autoComplete="email" placeholder="name@example.com" /><button disabled={s === "sending"}>{s === "sending" ? "Sending" : "Sign me up"}</button></div>
        <input name="website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />
        <p role="status">{msg || "Free. Leave with one click."}</p>
      </form>}
    </div></section>
  );
}

/** Adds "go" when the block comes into view, for the stamps that land on it. Without JavaScript or motion the stamps are simply there. */
export function OnView({ className, children }: { className: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null), [c, setC] = useState("");
  useEffect(() => {
    const el = ref.current; if (!el || calm() || el.getBoundingClientRect().top < innerHeight) return;
    setC("wait"); const o = new IntersectionObserver(([x]) => { if (x.isIntersecting) { setC("go"); o.disconnect(); } }, { threshold: 0.2 });
    o.observe(el); return () => o.disconnect();
  }, []);
  return <div ref={ref} className={`${className} ${c}`}>{children}</div>;
}

/** Price, coupon and sales tax: what the reader pays in this state. */
export function TaxCalc({ state, rate }: { state: string; rate: number }) {
  const [p, setP] = useState("60"), [c, setC] = useState("20"), num = (x: string) => Math.max(0, parseFloat(x.replace(",", ".")) || 0);
  const net = num(p) * (1 - Math.min(100, num(c)) / 100), tax = (net * rate) / 100, usd = (x: number) => x.toLocaleString("en-US", { style: "currency", currency: "USD" });
  return (
    <form className="cp-receipt" onSubmit={(e) => e.preventDefault()}>
      <p className="t">At {/^[AEIO]/.test(state) ? "an" : "a"} {state} checkout</p>
      <label>Price<input inputMode="decimal" value={p} onChange={(e) => setP(e.target.value)} /></label>
      <label>Coupon, % off<input inputMode="decimal" value={c} onChange={(e) => setC(e.target.value)} /></label>
      <dl aria-live="polite"><div><dt>After the coupon</dt><dd>{usd(net)}</dd></div><div><dt>Sales tax, {Number(rate.toFixed(2))}%</dt><dd>{usd(tax)}</dd></div><div className="sum"><dt>You pay</dt><dd>{usd(net + tax)}</dd></div></dl>
      <small>An estimate with the state’s average rate. Your town’s rate and the item can change it.</small>
    </form>
  );
}
