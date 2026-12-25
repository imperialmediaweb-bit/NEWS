"use client";
import { useState } from "react";

/** min = minutes to get there from the cruise terminals, an estimate with room to spare; hours[weekday] = opening and closing hour */
export type CruiseStop = { id: string; name: string; zone: "port" | "ybor"; min: number; how: string; stay: number; hours: Array<[number, number] | null>; price: number; kidPrice: number; text: string; url: string; kids?: boolean };
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const t = (h: number) => { const m = Math.round(h * 12) * 5, x = ((m % 1440) + 1440) % 1440, hh = Math.floor(x / 60); return `${hh % 12 || 12}:${String(x % 60).padStart(2, "0")} ${hh >= 12 ? "PM" : "AM"}`; };
const num = (s: string) => { const [a, b] = s.split(":").map(Number); return a + (b || 0) / 60; };
const money = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

export default function CruiseDay({ stops, parkHref }: { stops: CruiseStop[]; parkHref: string }) {
  const [mode, setMode] = useState<"before" | "after">("before"), [day, setDay] = useState(6), [from, setFrom] = useState("09:00"), [to, setTo] = useState("15:00");
  const [bags, setBags] = useState(false), [kids, setKids] = useState(false), [adults, setAdults] = useState(2), [children, setChildren] = useState(0);
  const start = num(from), end = num(to), back = end - (mode === "before" ? 1 : 2.75), has = kids && children > 0;
  const valid = Number.isFinite(start) && Number.isFinite(end) && end > start;

  /** Fill the hours: near the port first when time is short, Ybor City when there is room for the ride. */
  const plan: Array<{ at: number; s: CruiseStop; stay: number }> = [];
  let now = start, zone: "port" | "ybor" = "port", place = 0; // place = minutes back to the terminals from here
  if (valid) {
    const free = back - start, order = bags ? ["aquarium", "wharf"] : has ? ["aquarium", "wharf", "history", "riverwalk"] : free >= 4 ? ["museum", "lunch", "history", "riverwalk"] : ["history", "wharf", "riverwalk"];
    for (const id of order) {
      const s = stops.find((x) => x.id === id); if (!s) continue;
      const go = (plan.length ? (s.zone === zone ? 10 : 35) : s.min) / 60, o = s.hours[day]; if (!o) continue;
      const arrive = Math.max(now + go, o[0]), room = Math.min(o[1], back - s.min / 60) - arrive;
      if (arrive - now - go > 1 || room < Math.min(s.stay, 0.75)) continue;
      const stay = Math.min(s.stay, room); plan.push({ at: arrive, s, stay }); now = arrive + stay; zone = s.zone; place = s.min;
    }
  }
  const n = has ? children : 0, sum = plan.reduce((a, p) => a + p.s.price * adults + p.s.kidPrice * n, 0), leave = Math.max(back - place / 60, start);

  return (
    <div className="cg-calc cg-cruise">
      <h2>Plan my hours</h2>
      <div className="cg-pick" role="group" aria-label="When">
        <button type="button" aria-pressed={mode === "before"} onClick={() => { setMode("before"); setFrom("09:00"); setTo("15:00"); }}>Before my ship leaves</button>
        <button type="button" aria-pressed={mode === "after"} onClick={() => { setMode("after"); setFrom("09:00"); setTo("17:00"); }}>After my ship, before my flight</button>
      </div>
      <div className="cg-fields">
        <label>Day<select value={day} onChange={(e) => setDay(Number(e.target.value))}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></label>
        <label>Free from<input type="time" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label>{mode === "before" ? "Last boarding time" : "Flight leaves at"}<input type="time" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <label>Adults<input type="number" inputMode="numeric" min={1} max={9} value={adults} onChange={(e) => setAdults(Math.min(9, Math.max(1, Math.round(Number(e.target.value)) || 1)))} /></label>
        <label>Children<input type="number" inputMode="numeric" min={0} max={9} value={children} onChange={(e) => { const x = Math.min(9, Math.max(0, Math.round(Number(e.target.value)) || 0)); setChildren(x); setKids(x > 0); }} /></label>
      </div>
      <label className="cg-check"><input type="checkbox" checked={bags} onChange={(e) => setBags(e.target.checked)} />We have our bags with us</label>
      <div aria-live="polite">
        {!valid ? <p className="cg-verdict">The second time has to be later than the first one.</p> : !plan.length ? <p className="cg-verdict">{back - start < 1.25 ? `That is too tight for a visit. ${mode === "before" ? "Go straight to the terminal" : "Go straight to the airport"}.` : "Nothing on our list is open in those hours. The Riverwalk is always open and starts a few minutes from the terminals."}</p> : (
          <>
            <ol className="cg-line">
              {bags && <li><b>{t(start)}</b><div><strong>Leave the bags at the aquarium</strong><p>The terminals don&apos;t store luggage. The port says the Florida Aquarium, next to Terminal 2, keeps it free when you buy its discounted ticket. Ask for that ticket at the desk.</p></div></li>}
              {plan.map((p) => <li key={p.s.id}><b>{t(p.at)}</b><div><strong><a href={p.s.url} target="_blank" rel="noopener">{p.s.name}</a></strong><p>{p.s.how} {p.s.text} <i>{p.s.price ? `${money(p.s.price)} per adult${n ? `, ${money(p.s.kidPrice)} per child` : ""}.` : "Free to go in."}</i></p></div></li>)}
              <li data-back="true"><b>{t(leave)}</b><div><strong>Start back, whatever you are doing</strong><p>{mode === "before" ? `You are at the terminal by ${t(back)}, one hour before the last boarding time you entered. Use the time on your cruise line's papers, not the sailing time.` : `That leaves 45 minutes for the taxi to the airport and 2 hours before the flight. The taxi is a flat $40.${bags ? " Pick up your bags first." : ""}`}</p></div></li>
            </ol>
            <p className="cg-sum"><strong>{sum ? money(sum) : "$0"}</strong> in tickets for {adults} {adults === 1 ? "adult" : "adults"}{n ? ` and ${n} ${n === 1 ? "child" : "children"}` : ""}. Food and rides are extra; the streetcar is free.</p>
          </>
        )}
      </div>
      <p className="cg-small">Travel times are our estimates, with room to spare. If you drive to the ship, see <a href={parkHref}>cruise parking and prices</a>.</p>
    </div>
  );
}
