"use client";
import { useState } from "react";
import { MAX_TOWNS, TOWN_PACKS, parseTown, townPrice, usdWhole } from "@/lib/town-packs";

/** Pick the towns, see the price change, pay. The server checks the list and sets the price again. */
export default function TownsForm({ slug, st, states, start, acc, ink }: { slug: string; st: string; states: { st: string; name: string }[]; start: string[]; acc: string; ink: string }) {
  const [towns, setTowns] = useState<string[]>(start);
  const [town, setTown] = useState(""); const [state, setState] = useState(st);
  const [email, setEmail] = useState(""); const [serves, setServes] = useState(false); const [trap, setTrap] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const n = towns.length, price = townPrice(n), spare = price.covers - n;
  const [tens, fives, ones] = price.packs.length ? price.packs : [0, 0, 0];
  const on = [ones, fives, tens];

  /** One town, or a pasted list (one per line, or separated by ;). "Miami, FL" keeps its own state. */
  function add(text = town): string[] | null {
    const parts = text.split(/[;\n|]+/).map((x) => x.trim()).filter(Boolean);
    const next = [...towns];
    for (const p of parts) {
      const t = parseTown(p, state);
      if (!t) { setErr(`We can't read “${p.slice(0, 40)}”. Write only the town, like Tampa.`); return null; }
      if (!states.some((s) => s.st === t.st)) { setErr(`We don't have a newspaper in ${t.st}.`); return null; }
      const v = `${t.town}, ${t.st}`;
      if (!next.some((x) => x.toLowerCase() === v.toLowerCase())) next.push(v);
    }
    if (next.length > MAX_TOWNS) { setErr(`Up to ${MAX_TOWNS} towns in one order.`); return null; }
    setTowns(next); setTown(""); setErr(""); return next;
  }
  async function pay(e: React.FormEvent) {
    e.preventDefault();
    const list = town.trim() ? add() : towns; // a town typed but not added still counts
    if (!list) return;
    if (!list.length) { setErr("Add at least one town."); return; }
    if (list.length !== towns.length) { setErr("We added the town you typed. Check the new total, then continue."); return; }
    setBusy(true); setErr("");
    const r = await fetch("/api/directory/towns", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, towns: list, email, serves, company_url: trap }) }).then((x) => x.json()).catch(() => null);
    if (r?.url) { window.location.href = r.url; return; }
    setBusy(false); setErr(r?.error || "Something went wrong. Please try again.");
  }
  const field = "w-full rounded-xl border border-gray-400 bg-white px-4 py-3 text-[17px] focus:border-gray-900 focus:outline-none focus:ring-4 focus:ring-gray-200";
  return (
    <form onSubmit={pay}>
      <ul className="grid grid-cols-3 gap-2 sm:gap-3">
        {TOWN_PACKS.map((p, i) => (
          <li key={p.n} className="rounded-xl border-[3px] px-2 py-3 text-center transition-colors sm:py-4" style={{ borderColor: ink, background: on[i] ? "#ffc83d" : "#fff6e3" }}>
            <b className="block text-[15px] sm:text-[17px]">{p.n} {p.n === 1 ? "town" : "towns"}</b>
            <span className="pf-display block text-[30px] font-black leading-tight sm:text-[40px]">{usdWhole(p.cents)}</span>
            <span className="block text-[13.5px] text-gray-800 sm:text-[15px]">{p.n === 1 ? "for one" : `${usdWhole(p.cents / p.n)} each`}</span>
          </li>
        ))}
      </ul>

      <label htmlFor="town" className="mt-7 block text-[18px] font-bold">Town</label>
      <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_190px_auto]">
        <input id="town" value={town} data-voice onChange={(e) => setTown(e.target.value)} maxLength={1500} autoComplete="off" placeholder="Orlando" className={field}
          onPaste={(e) => { const t = e.clipboardData.getData("text"); if (/[;\n|]/.test(t.trim())) { e.preventDefault(); add(t); } }}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (town.trim()) add(); } }} />
        <select aria-label="State" value={state} onChange={(e) => setState(e.target.value)} className={field}>{states.map((s) => <option key={s.st} value={s.st}>{s.name}</option>)}</select>
        <button type="button" onClick={() => town.trim() && add()} className="rounded-xl border-[3px] px-6 py-3 text-[17px] font-black" style={{ borderColor: ink, color: ink }}>Add town</button>
      </div>
      {n > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Your towns">
          {towns.map((t) => (
            <li key={t} className="flex items-center rounded-lg bg-gray-100 pl-3 text-[16px]">{t}
              <button type="button" onClick={() => setTowns(towns.filter((x) => x !== t))} aria-label={`Remove ${t}`} className="grid h-11 w-11 place-items-center text-[20px] text-gray-600 hover:text-black">×</button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6 flex items-end justify-between gap-4 border-t-[3px] pt-4" style={{ borderColor: ink }} aria-live="polite">
        <p className="text-[17px]"><b>{n} {n === 1 ? "town" : "towns"}, 12 months</b>
          {spare > 0 && <span className="block text-[15px] text-gray-700">Add {spare} more {spare === 1 ? "town" : "towns"} for the same price.</span>}
        </p>
        <p className="pf-display text-[40px] font-black leading-none">{usdWhole(price.cents)}</p>
      </div>

      <label className="mt-6 block text-[17px] font-bold">Email for the receipt and the links
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className={`${field} mt-2 font-normal`} />
      </label>
      <input tabIndex={-1} aria-hidden autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} className="absolute -left-[9999px] h-px w-px" />
      <label className="mt-5 flex items-start gap-3 text-[16px]">
        <input type="checkbox" checked={serves} onChange={(e) => setServes(e.target.checked)} className="mt-1 h-5 w-5 shrink-0" />
        We serve customers in all of these towns.
      </label>
      {err && <p role="alert" className="mt-4 text-[16px] font-bold text-red-700">{err}</p>}
      <button disabled={busy || !serves} className="mt-5 w-full rounded-xl px-6 py-4 text-[19px] font-black text-white disabled:opacity-60" style={{ background: acc }}>{busy ? "Opening payment…" : n ? `Pay ${usdWhole(price.cents)}` : "Add a town to continue"}</button>
      <p className="mt-4 text-[15px] leading-relaxed text-gray-700">One payment, it does not renew. We check the towns, then your pages go live. If we decline, you get a full refund. The pages are marked “Sponsored listing”, they are not first in the list, and they are not meant to raise your Google ranking. <a href="/directory/terms" className="underline">Terms</a></p>
    </form>
  );
}
