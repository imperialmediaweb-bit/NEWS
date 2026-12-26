"use client";
import { useEffect, useState } from "react";
import { MAX_TOWNS, TOWN_PACKS, parseTown, townLine, townPrice, usdWhole } from "@/lib/town-packs";

const bigTowns = new Map<string, string[]>(); // state → its biggest towns in our directory, kept for this visit

/** A business's other locations and towns: tap the big ones, type the others; the price follows. Used at sign-up and on the order page. */
export default function TownPicker({ value, onChange, st, states, ink, own = "", onDraft }: { value: string[]; onChange: (v: string[]) => void; st: string; states: { st: string; name: string }[]; ink: string; own?: string; onDraft: (typing: boolean) => void }) {
  const [town, setTown] = useState(""); const [state, setState] = useState(st); const [err, setErr] = useState("");
  const [big, setBig] = useState<string[]>(bigTowns.get(st) || []);
  const [open, setOpen] = useState(-1); // the chosen town whose address and phone are being written
  const [edit, setEdit] = useState({ address: "", phone: "" });
  const n = value.length, price = townPrice(n), spare = price.covers - n;
  const [tens, fives, ones] = price.packs.length ? price.packs : [0, 0, 0];
  const on = [ones, fives, tens];
  useEffect(() => {
    let live = true;
    const had = bigTowns.get(state);
    setBig(had || []);
    if (!had) fetch(`/api/directory/towns?st=${state}`).then((r) => (r.ok ? r.json() : null)).then((j: { towns?: string[] } | null) => {
      if (!j?.towns) return;
      bigTowns.set(state, j.towns);
      if (live) setBig(j.towns);
    }).catch(() => null);
    return () => { live = false; };
  }, [state]);

  const placeOf = (line: string) => line.split(/ [@~] /)[0];
  const chosen = (t: string) => value.some((v) => placeOf(v).toLowerCase() === `${t}, ${state}`.toLowerCase());
  const drop = (line: string) => { onChange(value.filter((x) => x !== line)); setErr(""); setOpen(-1); };
  function tap(t: string) {
    if (chosen(t)) { onChange(value.filter((v) => placeOf(v).toLowerCase() !== `${t}, ${state}`.toLowerCase())); setErr(""); setOpen(-1); return; }
    if (n >= MAX_TOWNS) return setErr(`Up to ${MAX_TOWNS} in one order.`);
    onChange([...value, `${t}, ${state}`]); setErr("");
  }
  /** A typed town, or a pasted list (one per line, or separated by ;). "Miami, FL" keeps its own state. */
  function add(text = town) {
    const next = [...value];
    for (const p of text.split(/[;\n|]+/).map((x) => x.trim()).filter(Boolean)) {
      const t = parseTown(p, state);
      if (!t) return setErr(`We can't read “${p.slice(0, 40)}”. Write only the town, like Tampa.`);
      if (!states.some((s) => s.st === t.st)) return setErr(`We don't have a newspaper in ${t.st}.`);
      const v = townLine(t);
      if (!next.some((x) => x.toLowerCase() === v.toLowerCase())) next.push(v);
    }
    if (next.length > MAX_TOWNS) return setErr(`Up to ${MAX_TOWNS} in one order.`);
    onChange(next); setTown(""); setErr(""); onDraft(false);
  }
  /** Address and phone are saved as they type, so nothing is lost if they go straight to the button. */
  function detail(i: number, d: { address: string; phone: string }) {
    setEdit(d);
    onChange(value.map((x, k) => (k === i ? townLine({ ...parseTown(placeOf(x))!, ...d }) : x)));
  }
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
      <label className="mt-6 block text-[17px] font-bold">State
        <select value={state} onChange={(e) => setState(e.target.value)} className={field}>{states.map((s) => <option key={s.st} value={s.st}>{s.name}</option>)}</select>
      </label>
      {big.length > 0 && (
        <fieldset className="mt-5">
          <legend className="text-[17px] font-bold">Tap every town you want</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {big.filter((t) => !(state === st && t.toLowerCase() === own.trim().toLowerCase())).map((t) => (
              <button type="button" key={t} onClick={() => tap(t)} aria-pressed={chosen(t)} className="min-h-[44px] rounded-lg border-2 px-3.5 text-[16px] font-bold transition-colors"
                style={chosen(t) ? { background: ink, borderColor: ink, color: "#fff" } : { borderColor: "#9ca3af", color: "#111827" }}>{chosen(t) ? "✓ " : ""}{t}</button>
            ))}
          </div>
        </fieldset>
      )}
      <label className="mt-5 block text-[17px] font-bold" htmlFor="other-town">Another town</label>
      <div className="flex gap-2">
        <input id="other-town" value={town} data-voice onChange={(e) => { setTown(e.target.value); onDraft(!!e.target.value.trim()); }} maxLength={1500} autoComplete="off" placeholder="Type a town" className={`${field} min-w-0 flex-1`}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (town.trim()) add(); } }}
          onPaste={(e) => { const t = e.clipboardData.getData("text"); if (/[;\n|]/.test(t.trim())) { e.preventDefault(); add(t); } }} />
        <button type="button" onClick={() => town.trim() ? add() : setErr("Write the town first.")} className="mt-1 shrink-0 rounded-xl border-[3px] px-5 text-[17px] font-black" style={{ borderColor: ink, color: ink }}>Add</button>
      </div>
      {err && <p role="alert" className="mt-3 text-[16px] font-bold text-red-700">{err}</p>}

      {n > 0 && (
        <ul className="mt-6 divide-y divide-gray-200 border-y border-gray-200" aria-label="Your towns">
          {value.map((line, i) => {
            const t = parseTown(line)!, info = [t.address, t.phone].filter(Boolean).join(", ");
            return (
              <li key={i} className="py-1.5">
                <div className="flex items-center gap-2 text-[17px]">
                  <span className="min-w-0 flex-1"><b>{t.town}, {t.st}</b>{info && <span className="block text-[15px] text-gray-700">{info}</span>}</span>
                  <button type="button" onClick={() => { setOpen(open === i ? -1 : i); setEdit({ address: t.address, phone: t.phone }); }} aria-expanded={open === i} className="min-h-[44px] px-1 text-[15px] font-bold underline underline-offset-4">{open === i ? "Done" : info ? "Change" : "Add address or phone"}</button>
                  <button type="button" onClick={() => drop(line)} aria-label={`Remove ${t.town}, ${t.st}`} className="grid h-11 w-11 shrink-0 place-items-center text-[22px] text-gray-600 hover:text-black">×</button>
                </div>
                {open === i && (
                  <div className="grid gap-3 pb-4 pt-1 sm:grid-cols-2">
                    <label className="block text-[15px] font-bold">Street address there
                      <input autoFocus value={edit.address} onChange={(e) => detail(i, { ...edit, address: e.target.value })} maxLength={80} autoComplete="off" placeholder="12 Bay Street" className={field} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); setOpen(-1); } }} />
                    </label>
                    <label className="block text-[15px] font-bold">Phone there
                      <input type="tel" value={edit.phone} onChange={(e) => detail(i, { ...edit, phone: e.target.value })} maxLength={20} autoComplete="off" placeholder="(305) 555-0100" className={field} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); setOpen(-1); } }} />
                    </label>
                    <p className="text-[15px] text-gray-700 sm:col-span-2">Leave them empty if they are the same or you only serve this town.</p>
                    {(edit.address.trim() && !t.address) || (edit.phone.trim() && !t.phone) ? <p className="text-[15px] font-bold text-red-700 sm:col-span-2">{edit.address.trim() && !t.address ? "The address needs its street number. " : ""}{edit.phone.trim() && !t.phone ? "The phone needs 10 digits." : ""}</p> : null}
                  </div>
                )}
              </li>
            );
          })}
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
