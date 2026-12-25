"use client";
import { useState } from "react";

/** What airport parking costs for a trip, next to two flat-rate taxi rides. */
export default function ParkingCalc({ garages, taxi, url }: { garages: Array<[string, number, string]>; taxi: number; url: string }) {
  const [days, setDays] = useState(5);
  const set = (n: number) => setDays(Math.min(45, Math.max(1, Math.round(n) || 1)));
  const rows = [...garages.map(([n, p, t]) => ({ n, t, sum: p * days })), { n: "Taxi both ways", t: `Flat $${taxi} each way from downtown or the cruise port, before tip`, sum: taxi * 2 }];
  const max = Math.max(...rows.map((r) => r.sum)), low = Math.min(...rows.map((r) => r.sum));
  return (
    <div className="cg-calc">
      <h2>What will your trip cost?</h2>
      <div className="cg-calcin">
        <label htmlFor="cg-days">Days away</label>
        <button type="button" onClick={() => set(days - 1)} aria-label="One day less">−</button>
        <input id="cg-days" type="number" inputMode="numeric" min={1} max={45} value={days} onChange={(e) => set(Number(e.target.value))} />
        <button type="button" onClick={() => set(days + 1)} aria-label="One day more">+</button>
        <input type="range" min={1} max={30} value={Math.min(days, 30)} onChange={(e) => set(Number(e.target.value))} aria-label="Days away" />
      </div>
      <ul aria-live="polite">
        {rows.map((r) => (
          <li key={r.n} data-low={r.sum === low}>
            <b>{r.n}</b><strong>${r.sum}</strong>
            <i style={{ width: `${(r.sum / max) * 100}%` }} />
            <span>{r.t}{r.sum === low ? ". Lowest of the four" : ""}</span>
          </li>
        ))}
      </ul>
      <p className="cg-small">Full 24-hour days at the drive-up price, tax included, from the <a href={url} target="_blank" rel="noopener">airport&apos;s price list</a>. Booking online costs less.</p>
    </div>
  );
}
