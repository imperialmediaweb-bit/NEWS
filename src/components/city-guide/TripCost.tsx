"use client";
import { useState } from "react";

export type CostItem = { id: string; name: string; adult: number; child: number; note: string; from?: boolean; car?: boolean; url: string; on?: boolean };
type Prices = { taxi: number; garageDay: number; busDay: number; zooPark: number };
const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

export default function TripCost({ items, p, tax }: { items: CostItem[]; p: Prices; tax: number }) {
  const [adults, setAdults] = useState(2), [kids, setKids] = useState(0), [days, setDays] = useState(2), [food, setFood] = useState(50), [hotel, setHotel] = useState(0), [ride, setRide] = useState<"taxi" | "car" | "bus">("taxi");
  const [on, setOn] = useState(() => items.filter((i) => i.on).map((i) => i.id));
  const people = adults + kids, picked = items.filter((i) => on.includes(i.id)), nights = Math.max(0, days - 1);
  const rows = [
    { n: "Tickets", v: picked.reduce((a, i) => a + i.adult * adults + i.child * kids, 0), t: picked.length ? picked.map((i) => i.name).join(", ") : "Free places only" },
    { n: "Food", v: food * people * days * (1 + tax), t: `Your ${money(food)} per person a day, plus ${(tax * 100).toFixed(1)}% sales tax. Add a tip for table service` },
    ride === "car" ? { n: "Parking", v: p.garageDay * days + (on.includes("zoo") ? p.zooPark : 0), t: `City garage, up to $${p.garageDay} a day${on.includes("zoo") ? `, and $${p.zooPark} at the zoo` : ""}. Fuel and rental are extra` }
      : ride === "bus" ? { n: "Bus and streetcar", v: p.busDay * people * days, t: `The bus fare stops at $${p.busDay} a day per person, airport included. The streetcar is free` }
      : { n: "Airport taxi", v: p.taxi * 2, t: `$${p.taxi} flat each way for the car, before tip${picked.some((i) => i.car) ? ". Rides to North Tampa are extra" : ""}` },
    ...(hotel && nights ? [{ n: "Hotel", v: hotel * nights, t: `${nights} ${nights === 1 ? "night" : "nights"} at your price` }] : []),
  ];
  const total = rows.reduce((a, r) => a + r.v, 0), max = Math.max(...rows.map((r) => r.v), 1);
  const field = (label: string, v: number, set: (n: number) => void, lo: number, hi: number) => <label>{label}<input type="number" inputMode="numeric" min={lo} max={hi} value={v} onChange={(e) => set(Math.min(hi, Math.max(lo, Math.round(Number(e.target.value)) || lo)))} /></label>;
  return (
    <div className="cg-calc">
      <h2>Add up your trip</h2>
      <div className="cg-fields">
        {field("Adults", adults, setAdults, 1, 12)}{field("Children", kids, setKids, 0, 12)}{field("Days", days, setDays, 1, 14)}{field("Food per person a day ($)", food, setFood, 0, 500)}{field("Hotel per night, with taxes ($)", hotel, setHotel, 0, 3000)}
      </div>
      <div className="cg-pick" role="group" aria-label="Getting around">
        {([["taxi", "Taxi from the airport"], ["bus", "City bus"], ["car", "My own car"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={ride === k} onClick={() => setRide(k)}>{l}</button>)}
      </div>
      <fieldset className="cg-ticks"><legend>What do you want to see?</legend>{items.map((i) => (
        <label key={i.id} className="cg-check"><input type="checkbox" checked={on.includes(i.id)} onChange={(e) => setOn(e.target.checked ? [...on, i.id] : on.filter((x) => x !== i.id))} /><span><b>{i.name}</b> {i.from ? "from " : ""}${i.adult}{i.note ? <small>{i.note}</small> : null}</span></label>
      ))}</fieldset>
      <p className="cg-sum" aria-live="polite"><strong>{money(total)}</strong> for {people} {people === 1 ? "person" : "people"} and {days} {days === 1 ? "day" : "days"}{people > 1 ? `, or ${money(total / people)} each` : ""}{hotel || !nights ? "" : ", without a hotel"}.</p>
      <ul>{rows.map((r) => <li key={r.n}><b>{r.n}</b><strong>{money(r.v)}</strong><i style={{ width: `${(r.v / max) * 100}%` }} /><span>{r.t}.</span></li>)}</ul>
      <p className="cg-small">Food and hotel are your own numbers. Tickets use the adult and child prices on each official page; some add tax or fees at checkout.</p>
    </div>
  );
}
