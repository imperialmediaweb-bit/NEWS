"use client";
import { useState } from "react";
import TownPicker from "@/components/directory/TownPicker";
import { townPrice, usdWhole } from "@/lib/town-packs";

/** Pick the towns, see the price change, pay. The server checks the list and sets the price again. */
export default function TownsForm({ slug, st, states, start, own, acc, ink }: { own: string; slug: string; st: string; states: { st: string; name: string }[]; start: string[]; acc: string; ink: string }) {
  const [towns, setTowns] = useState<string[]>(start); const [draft, setDraft] = useState(false);
  const [email, setEmail] = useState(""); const [serves, setServes] = useState(false); const [trap, setTrap] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  async function pay(e: React.FormEvent) {
    e.preventDefault();
    if (draft) { setErr("Press “Add” for the town you typed, then check the total."); return; }
    if (!towns.length) { setErr("Add at least one town."); return; }
    setBusy(true); setErr("");
    const r = await fetch("/api/directory/towns", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, towns, email, serves, company_url: trap }) }).then((x) => x.json()).catch(() => null);
    if (r?.url) { window.location.href = r.url; return; }
    setBusy(false); setErr(r?.error || "Something went wrong. Please try again.");
  }
  return (
    <form onSubmit={pay}>
      <TownPicker value={towns} onChange={setTowns} st={st} states={states} ink={ink} own={own} onDraft={setDraft} />
      <label className="mt-6 block text-[17px] font-bold">Email for the receipt and the links
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className="mt-2 w-full rounded-xl border border-gray-400 bg-white px-4 py-3 text-[17px] font-normal focus:border-gray-900 focus:outline-none focus:ring-4 focus:ring-gray-200" />
      </label>
      <input tabIndex={-1} aria-hidden autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} className="absolute -left-[9999px] h-px w-px" />
      <label className="mt-5 flex items-start gap-3 text-[16px]">
        <input type="checkbox" checked={serves} onChange={(e) => setServes(e.target.checked)} className="mt-1 h-5 w-5 shrink-0" />
        We serve customers in all of these towns.
      </label>
      {err && <p role="alert" className="mt-4 text-[16px] font-bold text-red-700">{err}</p>}
      <button disabled={busy || !serves} className="mt-5 w-full rounded-xl px-6 py-4 text-[19px] font-black text-white disabled:opacity-60" style={{ background: acc }}>{busy ? "Opening payment…" : towns.length ? `Pay ${usdWhole(townPrice(towns.length).cents)}` : "Add a town to continue"}</button>
      <p className="mt-4 text-[15px] leading-relaxed text-gray-700">One payment, it does not renew. Your pages go live right after payment. If we can&apos;t accept the order, you get a full refund. The pages are marked “Sponsored listing”, and they are not first in the list. Only a location with its own street address can appear in Google; we promise no ranking. <a href="/directory/terms" className="underline">Terms</a></p>
    </form>
  );
}
