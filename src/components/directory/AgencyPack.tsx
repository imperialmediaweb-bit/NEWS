"use client";
import { useState } from "react";

const field = "mt-1 w-full rounded-xl border border-gray-400 bg-white px-4 py-3 text-[17px] font-normal focus:border-gray-900 focus:outline-none focus:ring-4 focus:ring-gray-200";
const usd = (c: number) => `$${Math.round(c / 100)}`;

/** Choose 5 or 10 places and pay. */
export function BuyPack({ packs, acc, ink }: { packs: { n: number; cents: number }[]; acc: string; ink: string }) {
  const [n, setN] = useState(packs[0].n); const [name, setName] = useState(""); const [email, setEmail] = useState(""); const [trap, setTrap] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const p = packs.find((x) => x.n === n)!;
  async function pay(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const r = await fetch("/api/directory/agency-pack", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ n, name, email, company_url: trap }) }).then((x) => x.json()).catch(() => null);
    if (r?.url) { window.location.href = r.url; return; }
    setBusy(false); setErr(r?.error || "Something went wrong. Nothing was charged.");
  }
  return (
    <form onSubmit={pay}>
      <fieldset>
        <legend className="text-[17px] font-bold">How many clients?</legend>
        <div className="mt-2 grid grid-cols-2 gap-3">
          {packs.map((x) => (
            <label key={x.n} className="cursor-pointer rounded-xl border-[3px] px-2 py-4 text-center transition-colors focus-within:ring-4 focus-within:ring-gray-300" style={{ borderColor: ink, background: x.n === n ? "#ffc83d" : "#fff6e3" }}>
              <input type="radio" name="n" checked={x.n === n} onChange={() => setN(x.n)} className="sr-only" />
              <b className="block text-[17px]">{x.n} clients</b>
              <span className="pf-display block text-[40px] font-black leading-tight">{usd(x.cents)}</span>
              <span className="block text-[15px] text-gray-800">about {usd(x.cents / x.n)} each</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="mt-6 block text-[17px] font-bold">Agency name<input required value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoComplete="organization" className={field} /></label>
      <label className="mt-4 block text-[17px] font-bold">Email for your private link<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={200} autoComplete="email" className={field} /></label>
      <input tabIndex={-1} aria-hidden autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} className="absolute -left-[9999px] h-px w-px" />
      {err && <p role="alert" className="mt-4 text-[16px] font-bold text-red-700">{err}</p>}
      <button disabled={busy} className="mt-6 w-full rounded-xl px-6 py-4 text-[19px] font-black text-white disabled:opacity-60" style={{ background: acc }}>{busy ? "Opening payment…" : `Pay ${usd(p.cents)}`}</button>
      <p className="mt-3 text-[15px] text-gray-700">One payment, it does not renew. Use the places within 12 months, in any state.</p>
    </form>
  );
}

/** The client's state decides the newspaper: opens that paper's form with one place of the pack. */
export function StartClient({ token, states, start, acc }: { token: string; states: { st: string; name: string; domain: string }[]; start: string; acc: string }) {
  const [st, setSt] = useState(start);
  const d = states.find((s) => s.st === st)?.domain;
  return (
    <div>
      <label className="block text-[17px] font-bold">Your client&apos;s state<select value={st} onChange={(e) => setSt(e.target.value)} className={field}>{states.map((s) => <option key={s.st} value={s.st}>{s.name}</option>)}</select></label>
      <a href={`https://${d}/directory/join?pack=${token}`} className="mt-4 block rounded-xl px-6 py-4 text-center text-[19px] font-black text-white" style={{ background: acc }}>Add a client</a>
    </div>
  );
}
