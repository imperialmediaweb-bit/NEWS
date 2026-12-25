"use client";

import { useEffect, useRef, useState } from "react";

type Stop = { time: string; name: string; note: string; price: string; hours: string; href: string; map: string; local: boolean; featured: boolean };
type Day = { date: string; title: string; stops: Stop[]; total: number; holiday: boolean };

const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

/** "I'm coming on ... for ... with ..., spending ...": one sentence in, a day drawn as a streetcar line out. */
export default function TripPlanner({ city, name, children }: { city: string; name: string; children: React.ReactNode }) {
  const [f, setF] = useState({ date: "", days: "2", who: "two adults", budget: "50", car: "no", wants: "" });
  const [days, setDays] = useState<Day[]>([]);
  const [state, setState] = useState<"" | "busy" | string>("");
  const out = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setF((x) => ({ ...x, date: today() }));
    try { const s = localStorage.getItem(`guide-plan-${city}`); if (s) setDays(JSON.parse(s)); } catch { /* storage is off */ }
  }, [city]);
  const set = (k: string) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  async function plan(e: React.FormEvent) {
    e.preventDefault();
    if (state === "busy") return;
    setState("busy");
    const r = await fetch("/api/city-guide", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "plan", city, ...f, car: f.car === "yes" }) }).then((x) => x.json()).catch(() => null);
    if (!r?.days) { setState(r?.error || "No connection. Check your internet and try again."); return; }
    setState(""); setDays(r.days);
    try { localStorage.setItem(`guide-plan-${city}`, JSON.stringify(r.days)); } catch { /* storage is off */ }
    setTimeout(() => out.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }), 60);
  }

  return (
    <>
      <div className="cg-hero">
      {children}
      <form id="plan" onSubmit={plan} className="cg-panel">
        <p className="cg-sentence">
          <label>I&apos;m coming on <input type="date" required value={f.date} min={today()} onChange={set("date")} aria-label="First day" suppressHydrationWarning /></label>{" "}
          <label>for <select value={f.days} onChange={set("days")} aria-label="Number of days">{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} day{n > 1 ? "s" : ""}</option>)}</select></label>{" "}
          <label>as <select value={f.who} onChange={set("who")} aria-label="Who is coming">{["two adults", "one person", "a family with small kids", "a family with teens", "friends", "seniors"].map((w) => <option key={w}>{w}</option>)}</select></label>{" "}
          <label>spending up to <select value={f.budget} onChange={set("budget")} aria-label="Tickets budget per adult per day">{[["0", "$0"], ["25", "$25"], ["50", "$50"], ["100", "$100"], ["200", "$200"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select> a day on tickets,</label>{" "}
          <label><select value={f.car} onChange={set("car")} aria-label="Car">{[["no", "without a car"], ["yes", "with a car"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>.</label>
        </p>
        <div className="cg-go">
          <input value={f.wants} onChange={set("wants")} maxLength={300} aria-label="Anything special" placeholder="Anything special? Cuban food, history, no long walks…" />
          <button disabled={state === "busy"}>{state === "busy" ? "Planning…" : "Plan my trip"}</button>
        </div>
        {state && state !== "busy" && <p role="alert" className="cg-err">{state}</p>}
      </form>
      </div>

      <div ref={out} className="scroll-mt-16" aria-live="polite">
        {days.length > 0 && (
          <section className="cg-wrap cg-plan">
            <div className="cg-planhead">
              <h2>Your {days.length === 1 ? "day" : `${days.length} days`} in {name}</h2>
              <span className="cg-noprint">
                <button type="button" onClick={() => window.print()}>Print</button>
                <button type="button" onClick={() => { setDays([]); try { localStorage.removeItem(`guide-plan-${city}`); } catch { /* storage is off */ } }}>Clear</button>
              </span>
            </div>
            <div className="cg-days">{days.map((d, i) => <Line key={`${d.date}${i}`} d={d} />)}</div>
            <p className="cg-small">Totals are entry tickets for one adult; food, parking and tax are not included. Opening hours can change, so check the link before you go. The plan is saved on this device.</p>
          </section>
        )}
      </div>
    </>
  );
}

/** One day as a line with stops; the streetcar rides down it as the reader scrolls. */
function Line({ d }: { d: Day }) {
  const box = useRef<HTMLOListElement>(null), car = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const move = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const b = box.current, c = car.current; if (!b || !c) return;
        const r = b.getBoundingClientRect(), p = Math.min(1, Math.max(0, (innerHeight * 0.45 - r.top) / r.height));
        c.style.transform = `translateY(${p * (r.height - 52)}px)`;
      });
    };
    move(); addEventListener("scroll", move, { passive: true });
    return () => { removeEventListener("scroll", move); cancelAnimationFrame(raf); };
  }, [d]);
  return (
    <article className="cg-day">
      <h3>{d.date}</h3>
      <p className="cg-daytitle">{d.title}</p>
      {d.holiday && <p className="cg-warn">This is a holiday or its eve. Many places close or cut their hours: call before you go.</p>}
      <ol ref={box} className="cg-line">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={car} src="/guide/icons/streetcar.webp" alt="" className="cg-car" width={52} height={52} />
        {d.stops.map((s, i) => (
          <li key={i} style={{ animationDelay: `${i * 90}ms` }}>
            <span className="cg-time">{s.time}</span>
            <a href={s.href} {...(s.local ? {} : { target: "_blank", rel: "noopener" })}>{s.name}</a>
            {s.price && <b className="cg-band">{s.price}</b>}
            {s.featured && <em className="cg-feat">★ Featured</em>}
            <p>{s.note}</p>
            <p className="cg-small">{s.hours}{s.hours ? ". " : ""}<a href={s.map} target="_blank" rel="noopener">Map</a></p>
          </li>
        ))}
      </ol>
      <p className="cg-total">Tickets for one adult <b>${d.total}</b></p>
    </article>
  );
}
