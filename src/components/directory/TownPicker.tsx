"use client";
import { useState } from "react";
import { MAX_TOWNS, TOWN_PACKS, parseTown, townLine, townPrice, usdWhole } from "@/lib/town-packs";

/** A business's other locations and towns, with the price as they add them. Used at sign-up and on the order page. */
export default function TownPicker({ value, onChange, st, states, ink, onDraft }: { value: string[]; onChange: (v: string[]) => void; st: string; states: { st: string; name: string }[]; ink: string; onDraft: (typing: boolean) => void }) {
  const [town, setTown] = useState(""); const [address, setAddress] = useState(""); const [state, setState] = useState(st); const [err, setErr] = useState("");
  const n = value.length, price = townPrice(n), spare = price.covers - n;
  const [tens, fives, ones] = price.packs.length ? price.packs : [0, 0, 0];
  const on = [ones, fives, tens];
  /** One town, or a pasted list (one per line, or separated by ;). "Miami, FL" keeps its own state. */
  function add(text = town, at = address) {
    const next = [...value];
    for (const p of text.split(/[;\n|]+/).map((x) => x.trim()).filter(Boolean)) {
      const t = parseTown(p, state);
      if (!t) return setErr(`We can't read “${p.slice(0, 40)}”. Write only the town, like Tampa.`);
      if (!states.some((s) => s.st === t.st)) return setErr(`We don't have a newspaper in ${t.st}.`);
      if (at.trim() && !/\d/.test(at)) return setErr("Write the street address with its number, like 12 Bay Street, or leave it empty.");
      const v = townLine({ ...t, address: at || t.address });
      if (!next.some((x) => x.toLowerCase() === v.toLowerCase())) next.push(v);
    }
    if (next.length > MAX_TOWNS) return setErr(`Up to ${MAX_TOWNS} in one order.`);
    onChange(next); setTown(""); setAddress(""); setErr(""); onDraft(false);
  }
  const enter = (e: React.KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); if (town.trim()) add(); } };
  const field = "mt-1 w-full rounded-xl border border-gray-400 bg-white px-4 py-3 text-[17px] font-normal focus:border-gray-900 focus:outline-none focus:ring-4 focus:ring-gray-200";
  return (
    <div>
      <ul className="grid grid-cols-3 gap-2 sm:gap-3">
        {TOWN_PACKS.map((p, i) => (
          <li key={p.n} className="rounded-xl border-[3px] px-2 py-3 text-center transition-colors sm:py-4" style={{ borderColor: ink, background: on[i] ? "#ffc83d" : "#fff6e3" }}>
            <b className="block text-[15px] sm:text-[17px]">{p.n} {p.n === 1 ? "page" : "pages"}</b>
            <span className="pf-display block text-[30px] font-black leading-tight sm:text-[40px]">{usdWhole(p.cents)}</span>
            <span className="block text-[13.5px] text-gray-800 sm:text-[15px]">{p.n === 1 ? "for one" : `${usdWhole(p.cents / p.n)} each`}</span>
          </li>
        ))}
      </ul>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <label className="block text-[17px] font-bold">Town
          <input value={town} data-voice onChange={(e) => { setTown(e.target.value); onDraft(!!e.target.value.trim()); }} maxLength={1500} autoComplete="off" placeholder="Orlando" className={field} onKeyDown={enter}
            onPaste={(e) => { const t = e.clipboardData.getData("text"); if (/[;\n|]/.test(t.trim())) { e.preventDefault(); add(t, ""); } }} />
        </label>
        <label className="block text-[17px] font-bold">State
          <select value={state} onChange={(e) => setState(e.target.value)} className={field}>{states.map((s) => <option key={s.st} value={s.st}>{s.name}</option>)}</select>
        </label>
        <label className="block text-[17px] font-bold sm:col-span-2">Street address there <span className="font-normal text-gray-600">(only if you have a location in this town)</span>
          <input value={address} onChange={(e) => setAddress(e.target.value)} maxLength={80} autoComplete="off" placeholder="12 Bay Street" className={field} onKeyDown={enter} />
        </label>
      </div>
      <button type="button" onClick={() => town.trim() ? add() : setErr("Write the town first.")} className="mt-3 w-full rounded-xl border-[3px] px-6 py-3 text-[17px] font-black sm:w-auto" style={{ borderColor: ink, color: ink }}>Add this town</button>
      {err && <p role="alert" className="mt-3 text-[16px] font-bold text-red-700">{err}</p>}
      {n > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Your towns">
          {value.map((t) => (
            <li key={t} className="flex items-center rounded-lg bg-gray-100 pl-3 text-[16px]">{t.replace(" @ ", ": ")}
              <button type="button" onClick={() => onChange(value.filter((x) => x !== t))} aria-label={`Remove ${t}`} className="grid h-11 w-11 place-items-center text-[20px] text-gray-600 hover:text-black">×</button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-6 flex items-end justify-between gap-4 border-t-[3px] pt-4" style={{ borderColor: ink }} aria-live="polite">
        <p className="text-[17px]"><b>{n} {n === 1 ? "page" : "pages"}, 12 months</b>
          {spare > 0 && <span className="block text-[15px] text-gray-700">Add {spare} more for the same price.</span>}
        </p>
        <p className="pf-display text-[40px] font-black leading-none">{usdWhole(price.cents)}</p>
      </div>
    </div>
  );
}
