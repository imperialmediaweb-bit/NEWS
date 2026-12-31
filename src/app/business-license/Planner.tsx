"use client";
import { useEffect, useState } from "react";
import type { FlatPlace, Office, Place, Setup, Step } from "@/config/business-guides";

const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
// state fees keep their cents
const fee = (n: number) => (Number.isInteger(n) ? usd(n) : `$${n.toFixed(2)}`);
const pick = "min-h-[46px] border-2 px-4 py-2 text-[15.5px] font-bold transition-colors";

function Choice<T extends string | number | boolean>({ q, value, set, options }: { q: string; value: T; set: (v: T) => void; options: Array<[T, string]> }) {
  return (
    <div role="group" aria-label={q}>
      <p className="text-[16px] font-bold">{q}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map(([v, l]) => (
          <button key={String(v)} type="button" aria-pressed={v === value} onClick={() => set(v)} className={`${pick} ${v === value ? "border-[var(--sp-ink)] bg-[var(--sp-ink)] text-white" : "border-black/20 bg-white hover:border-[var(--sp-ink)]"}`}>{l}</button>
        ))}
      </div>
    </div>
  );
}

/** A few questions, then the reader's own steps with ticks and the state's total. The ticks stay on this device. */
export function Planner({ steps, state }: { steps: Step[]; state: string }) {
  const key = `biz-steps-${state}`;
  const [setup, setSetup] = useState<Setup>("llc"), [sells, setSells] = useState(true), [staff, setStaff] = useState(0), [home, setHome] = useState(true), [tradeName, setTrade] = useState(false), [licensed, setLicensed] = useState(false);
  const [done, setDone] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  // the answers and the ticks come back when the reader does
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(key) || "null");
      if (v && Array.isArray(v.done)) { setDone(v.done); if (["self", "llc", "corp"].includes(v.setup)) setSetup(v.setup); setSells(!!v.sells); setStaff(Number(v.staff) || 0); setHome(!!v.home); setTrade(!!v.tradeName); setLicensed(!!v.licensed); }
    } catch {}
    setReady(true);
  }, [key]);
  useEffect(() => { if (ready) try { localStorage.setItem(key, JSON.stringify({ setup, sells, staff, home, tradeName, licensed, done })); } catch {} }, [ready, key, setup, sells, staff, home, tradeName, licensed, done]);
  const tick = (id: string) => setDone((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]));
  const mine = steps.filter(({ when: w }) => !w || ((!w.setup || w.setup.includes(setup)) && (w.sells === undefined || w.sells === sells) && (w.staff === undefined || staff >= w.staff) && (w.home === undefined || w.home === home) && (!w.tradeName || tradeName) && (!w.licensed || licensed)));
  const start = mine.filter((s) => !s.yearly).reduce((a, s) => a + (s.cost || 0), 0), yearly = mine.filter((s) => s.yearly).reduce((a, s) => a + (s.cost || 0), 0);
  const n = mine.filter((s) => done.includes(s.id)).length;
  return (
    <div className="grid gap-px bg-black/10 shadow-[0_18px_50px_-24px_rgba(0,0,0,.4)] lg:grid-cols-[360px_1fr]">
      <div className="space-y-6 bg-[#fbfaf6] p-5 md:p-7">
        <Choice q="How will you set it up?" value={setup} set={setSetup} options={[["self", "In my own name"], ["llc", "LLC"], ["corp", "Corporation"]]} />
        <Choice q="Where will you work?" value={home} set={setHome} options={[[true, "From home"], [false, "Store or office"]]} />
        <Choice q="Will you sell goods?" value={sells} set={setSells} options={[[true, "Yes"], [false, "No, services only"]]} />
        <Choice q="How many workers in the first year?" value={staff} set={setStaff} options={[[0, "Just me"], [1, "1 or 2"], [3, "3 or more"]]} />
        <Choice q="Does your trade need a state license?" value={licensed} set={setLicensed} options={[[false, "No"], [true, "Yes, or not sure"]]} />
        <Choice q="Will you use another business name?" value={tradeName} set={setTrade} options={[[false, "No"], [true, "Yes"]]} />
      </div>
      <div className="bg-white p-5 md:p-7">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3" aria-live="polite">
          <p><span className="block text-[40px] font-black leading-none md:text-[52px]">{fee(start)}</span><span className="mt-1 block text-[15px] text-[#4b505b]">in state fees to start{yearly ? `, then ${fee(yearly)} a year` : ""}</span></p>
          <p className="text-[15px] font-bold">{n} of {mine.length} steps done</p>
        </div>
        <div className="mt-4 h-2 overflow-hidden bg-black/10" aria-hidden><div className="h-full origin-left transition-transform duration-500 motion-reduce:transition-none" style={{ background: "var(--sp-acc)", transform: `scaleX(${mine.length ? n / mine.length : 0})` }} /></div>
        <ol className="mt-3">
          {mine.map((s) => {
            const ok = done.includes(s.id);
            return (
              <li key={s.id} className="flex gap-4 border-b border-black/10 py-4 last:border-0">
                <input id={`b-${s.id}`} type="checkbox" checked={ok} onChange={() => tick(s.id)} className="mt-0.5 h-6 w-6 shrink-0 cursor-pointer" style={{ accentColor: "var(--sp-acc)" }} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <label htmlFor={`b-${s.id}`} className={`cursor-pointer text-[17.5px] font-bold leading-snug ${ok ? "text-[#5b606b] line-through" : ""}`}>{s.name}</label>
                    <span className="text-[15px] font-bold">{s.cost === undefined ? s.costNote : s.cost === 0 ? "Free" : `${fee(s.cost)}${s.yearly ? " a year" : ""}`}</span>
                  </div>
                  <p className="mt-1 text-[15.5px] leading-relaxed text-[#3b3f48]">{s.why}</p>
                  <a href={s.link} {...(s.link.startsWith("#") ? {} : { target: "_blank", rel: "noopener" })} className="mt-1 inline-block text-[15px] font-bold underline underline-offset-4">{s.linkName}</a>
                </div>
              </li>
            );
          })}
        </ol>
        <p className="mt-3 text-[14.5px] text-[#5b606b]">The total covers state fees only. Local license, county and insurance costs come on top. Your ticks stay on this device.</p>
      </div>
    </div>
  );
}

export function LocalCost({ places }: { places: Place[] }) {
  const [id, setId] = useState(places[0].id), [sales, setSales] = useState(60000), [staff, setStaff] = useState(1);
  const p = places.find((x) => x.id === id) || places[0], over = Math.max(0, sales - (p.free || 0)) / 1000;
  const people = p.perStaff ? Math.max(0, staff - (p.freeStaff || 0)) * p.perStaff : 0, fixed = p.fee + (p.base || 0) + people;
  const [lo, hi] = p.rate.map((r) => fixed + over * r);
  return (
    <div className="grid gap-8 bg-white p-5 shadow-[0_18px_50px_-24px_rgba(0,0,0,.4)] md:grid-cols-2 md:p-8">
      <div className="space-y-6">
        <Choice q="Where is the business?" value={id} set={setId} options={places.map((x) => [x.id, x.name] as [string, string])} />
        <label className="block text-[16px] font-bold">Sales you expect in a year: {usd(sales)}
          <input type="range" min={0} max={500000} step={5000} value={sales} onChange={(e) => setSales(+e.target.value)} className="mt-3 block h-8 w-full cursor-pointer" style={{ accentColor: "var(--sp-acc)" }} /></label>
        {p.perStaff ? <label className="block text-[16px] font-bold">People working there: {staff}
          <input type="range" min={1} max={25} value={staff} onChange={(e) => setStaff(+e.target.value)} className="mt-3 block h-8 w-full cursor-pointer" style={{ accentColor: "var(--sp-acc)" }} /></label> : null}
      </div>
      <div aria-live="polite">
        <p className="text-[34px] font-black leading-none md:text-[44px]">{over ? `${usd(lo)} to ${usd(hi)}` : usd(lo)}</p>
        <p className="mt-2 text-[15.5px] text-[#4b505b]">for the first year&apos;s local license, by type of business</p>
        <table className="mt-5 w-full text-[15.5px]"><tbody>
          <tr className="border-b border-black/10"><td className="py-2.5 pr-3">Application fee</td><td className="text-right font-bold">{usd(p.fee)}</td></tr>
          {p.base ? <tr className="border-b border-black/10"><td className="py-2.5 pr-3">Flat tax</td><td className="text-right font-bold">{usd(p.base)}</td></tr> : null}
          <tr className="border-b border-black/10"><td className="py-2.5 pr-3">Tax on sales{p.free ? ` above ${usd(p.free)}` : ""}</td><td className="whitespace-nowrap text-right font-bold">{over ? `${usd(over * p.rate[0])} to ${usd(over * p.rate[1])}` : "$0"}</td></tr>
          {p.perStaff ? <tr className="border-b border-black/10"><td className="py-2.5 pr-3">Employees after the first</td><td className="text-right font-bold">{usd(people)}</td></tr> : null}
        </tbody></table>
        <p className="mt-4 text-[15px] leading-relaxed text-[#3b3f48]">{p.note} <a href={p.link} target="_blank" rel="noopener" className="font-bold underline underline-offset-4">Official fees</a></p>
      </div>
    </div>
  );
}

/** A local tax set by type of business and size, straight from the office's own fee list. */
export function FlatCost({ places }: { places: FlatPlace[] }) {
  const [id, setId] = useState(places[0].id), [cls, setCls] = useState(places[0].classes[0].id), [people, setPeople] = useState(1), [seats, setSeats] = useState(30);
  const p = places.find((x) => x.id === id) || places[0], c = p.classes.find((x) => x.id === cls) || p.classes[0];
  const top = c.tiers?.[c.tiers.length - 1][0] ?? 9999, max = c.ask === "seats" ? 200 : Math.min(top, 30), n = Math.min(c.ask === "seats" ? seats : people, max);
  const sized = !!c.each || (c.tiers?.length || 0) > 1, cost = c.each ? c.each * n : c.tiers!.find(([m]) => n <= m)![1];
  return (
    <div className="grid gap-8 bg-white p-5 shadow-[0_18px_50px_-24px_rgba(0,0,0,.4)] md:grid-cols-2 md:p-8">
      <div className="space-y-6">
        <Choice q="Where is the business?" value={p.id} set={(v) => { setId(v); setCls((places.find((x) => x.id === v) || places[0]).classes[0].id); }} options={places.map((x) => [x.id, x.name] as [string, string])} />
        <Choice q="What kind of business?" value={c.id} set={setCls} options={p.classes.map((x) => [x.id, x.name] as [string, string])} />
        {sized && <label className="block text-[16px] font-bold">{c.ask === "seats" ? "Seats for customers" : "People working there, you included"}: {n}
          <input type="range" min={1} max={max} value={n} onChange={(e) => (c.ask === "seats" ? setSeats : setPeople)(+e.target.value)} className="mt-3 block h-8 w-full cursor-pointer" style={{ accentColor: "var(--sp-acc)" }} /></label>}
      </div>
      <div aria-live="polite">
        <p className="text-[40px] font-black leading-none md:text-[52px]">{usd(cost)}</p>
        <p className="mt-2 text-[15.5px] text-[#4b505b]">a year in local business tax</p>
        {c.tiers && c.tiers.length > 1 && <table className="mt-5 w-full text-[15.5px]"><tbody>{c.tiers.map(([m, f], i) => {
          const from = i ? c.tiers![i - 1][0] + 1 : 1, on = f === cost;
          return <tr key={m} className={`border-b border-black/10 ${on ? "font-bold" : ""}`}><td className="py-2 pr-3">{m >= 9999 ? `${from} or more` : `${from} to ${m}`} {c.ask === "seats" ? "seats" : "people"}</td><td className="text-right">{usd(f)}</td></tr>;
        })}</tbody></table>}
        <p className="mt-4 text-[15px] leading-relaxed text-[#3b3f48]">{p.note} <a href={p.link} target="_blank" rel="noopener" className="font-bold underline underline-offset-4">Official fees</a></p>
      </div>
    </div>
  );
}

export function OfficeFinder({ offices, hint }: { offices: Office[]; hint: string }) {
  const [q, setQ] = useState("");
  const hits = offices.filter((o) => o.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="bg-white p-5 shadow-[0_18px_50px_-24px_rgba(0,0,0,.4)] md:p-8">
      <label className="block text-[16px] font-bold">Find your city or county
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={hint} className="mt-2 block h-12 w-full max-w-[420px] border-2 border-black/25 px-4 text-[17px] font-normal outline-none focus:border-[var(--sp-ink)]" /></label>
      <ul className="mt-5 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3" aria-live="polite">
        {hits.map((o) => (
          <li key={o.name} className="border-b border-black/10 py-3">
            <span className="flex flex-wrap items-baseline justify-between gap-x-3">{o.link ? <a href={o.link} target="_blank" rel="noopener" className="text-[16.5px] font-bold underline underline-offset-4">{o.name}</a> : <b className="text-[16.5px]">{o.name}</b>}
              {o.phone && <a href={`tel:+1${o.phone.replace(/\D/g, "")}`} className="whitespace-nowrap py-1 text-[16px] underline decoration-black/30 underline-offset-4">{o.phone}</a>}</span>
            {o.note && <span className="block text-[14.5px] text-[#4b505b]">{o.note}</span>}
          </li>
        ))}
      </ul>
      {!hits.length && <p className="mt-4 text-[16px]">Not on our list yet. Call city hall if the address is inside a city, or the county office if it is not.</p>}
    </div>
  );
}
