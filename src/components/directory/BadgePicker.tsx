"use client";
import { useState } from "react";
import { BADGES } from "@/lib/business-badges";

/** Owner dashboard: tick up to 8 badges; customers can filter by them. */
export default function BadgePicker({ token, businessId, current }: { token: string; businessId: number; current: string[] }) {
  const [sel, setSel] = useState<string[]>(current);
  const [msg, setMsg] = useState("");
  async function save(next: string[]) {
    setSel(next); setMsg("Saving…");
    const r = await fetch("/api/directory/badges", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, business_id: businessId, badges: next }) }).then((x) => x.json()).catch(() => null);
    setMsg(r?.ok ? "Saved ✓" : r?.error || "Not saved, try again.");
  }
  return (
    <div className="mt-4 rounded-lg bg-white p-4 text-[15px] shadow-sm ring-1 ring-black/5">
      <b>🏷️ Your badges</b> <span className="text-gray-600">Tick what is true (up to 8). They show on your page and customers can filter by them.</span>
      <div className="mt-3 flex flex-wrap gap-2">
        {BADGES.map(([k, ic, label]) => { const on = sel.includes(k); return (
          <button key={k} type="button" disabled={!on && sel.length >= 8} onClick={() => save(on ? sel.filter((x) => x !== k) : [...sel, k])}
            className={`rounded-full border px-3 py-1.5 text-[14px] font-semibold transition disabled:opacity-40 ${on ? "border-gray-900 bg-gray-900 text-white" : "border-gray-300 bg-white hover:border-gray-900"}`}>{ic} {label}</button>); })}
      </div>
      {msg && <p className="mt-2 text-[13.5px] text-gray-600">{msg}</p>}
    </div>
  );
}
