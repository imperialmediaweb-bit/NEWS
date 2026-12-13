"use client";
import { useState } from "react";

/** The ballot for one town and field: pick a business, give an email, confirm from the inbox. */
export default function RcVote({ nominees, city, category, acc, preselect, open }: {
  nominees: Array<{ name: string; slug: string; address: string | null }>; city: string; category: string; acc: string; preselect?: string; open: boolean;
}) {
  const [pick, setPick] = useState(nominees.some((n) => n.slug === preselect) ? preselect! : "");
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const shown = q ? nominees.filter((n) => n.name.toLowerCase().includes(q.toLowerCase())) : nominees;
  async function send(e: React.FormEvent) {
    e.preventDefault();
    setErr(""); setState("sending");
    const r = await fetch("/api/readers-choice/vote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ city, category, slug: pick, email, website: (e.target as HTMLFormElement).website?.value || "" }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setErr(j.error || "Something went wrong. Try again."); setState("idle"); return; }
    setState("sent");
  }
  if (state === "sent") return (
    <div className="rounded-2xl bg-white p-6 text-center shadow-sm ring-1 ring-black/5">
      <p className="text-[22px] font-black">Check your inbox</p>
      <p className="mt-2 text-[16px] text-gray-700">We sent a link to <b>{email}</b>. Your vote counts once you click it.</p>
    </div>
  );
  return (
    <form onSubmit={send} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
      {nominees.length > 8 && <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name" className="mb-3 w-full rounded-lg border border-gray-300 px-3 py-2 text-[15px]" />}
      <ul className="max-h-[520px] space-y-2 overflow-auto pr-1">
        {shown.map((n) => (
          <li key={n.slug}>
            <label className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 p-3 transition ${pick === n.slug ? "bg-amber-50" : "border-gray-200 hover:border-gray-400"}`} style={pick === n.slug ? { borderColor: acc } : undefined}>
              <input type="radio" name="pick" value={n.slug} checked={pick === n.slug} onChange={() => setPick(n.slug)} disabled={!open} className="h-5 w-5" />
              <span className="min-w-0"><span className="block text-[16.5px] font-bold leading-snug">{n.name}</span>{n.address && <span className="block text-[13px] text-gray-500">{n.address}</span>}</span>
            </label>
          </li>
        ))}
      </ul>
      {open ? (
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email (to confirm your vote)" className="flex-1 rounded-lg border border-gray-300 px-3 py-2.5 text-[15px]" />
          <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
          <button disabled={!pick || state === "sending"} className="rounded-lg px-6 py-2.5 text-[16px] font-black text-white disabled:opacity-50" style={{ background: acc }}>{state === "sending" ? "Sending…" : "Vote"}</button>
        </div>
      ) : <p className="mt-4 text-[15px] font-semibold text-gray-600">Voting is closed.</p>}
      {err && <p className="mt-2 text-[14px] font-semibold text-red-700">{err}</p>}
      <p className="mt-3 text-[12.5px] text-gray-500">One vote per person in each category, confirmed by email. Votes cannot be bought. We use your email only to confirm the vote.</p>
    </form>
  );
}
