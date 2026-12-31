"use client";
import { useState } from "react";

export type Town = { city: string; href: string; races: number };

/** Every town with a vote: the biggest in view, the rest one tap away, all of them searchable. */
export default function TownFinder({ towns, first = 60 }: { towns: Town[]; first?: number }) {
  const [q, setQ] = useState("");
  const s = q.trim().toLowerCase(), hits = s ? towns.filter((t) => t.city.toLowerCase().includes(s)) : towns.slice(0, first);
  const rest = s ? [] : towns.slice(first).sort((a, b) => a.city.localeCompare(b.city));
  const chip = (t: Town) => (
    <a key={t.href} href={t.href} className="rounded-full border border-gray-300 bg-white px-4 py-2 text-[15px] font-bold hover:border-gray-900">{t.city} <span className="text-gray-600">· {t.races} {t.races === 1 ? "category" : "categories"}</span></a>
  );
  return (
    <>
      <label className="mt-3 block text-[15px] text-gray-700">{towns.length.toLocaleString("en-US")} towns have a vote. Find yours:
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Town name" className="mt-2 block h-12 w-full max-w-[420px] rounded-lg border-2 border-gray-400 bg-white px-4 text-[17px] text-gray-900 outline-none focus:border-gray-900" /></label>
      <div className="mt-4 flex flex-wrap gap-2" aria-live="polite">{hits.map(chip)}</div>
      {!hits.length && <p className="mt-2 text-[16px]">No vote there yet. A town needs three businesses in the same field. <a href="/directory/join" className="font-bold underline">Add one free</a>.</p>}
      {rest.length > 0 && (
        <details className="mt-5">
          <summary className="cursor-pointer py-2 text-[16px] font-bold underline underline-offset-4">Show {rest.length} more towns</summary>
          <div className="mt-3 flex flex-wrap gap-2">{rest.map(chip)}</div>
        </details>
      )}
    </>
  );
}
