"use client";
import { useState } from "react";

/** "Get alerts about this business": new deals and news, by email, at most once a day. */
export default function FollowBox({ slug, name, acc }: { slug: string; name: string; acc: string }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [err, setErr] = useState("");
  if (state === "sent") return <div className="rounded-2xl bg-green-50 p-5 text-[15px] font-bold text-green-800 ring-1 ring-green-200">Check your inbox and confirm. Then you&apos;ll hear about new deals and news from {name}.</div>;
  return (
    <form onSubmit={async (e) => { e.preventDefault(); setState("busy"); setErr(""); const r = await fetch("/api/directory/alerts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, email }) }).then(async (x) => ({ ok: x.ok, j: await x.json().catch(() => ({})) })).catch(() => null); if (r?.ok) setState("sent"); else { setErr(r?.j?.error || "Something went wrong."); setState("idle"); } }} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
      <p className="pf-display text-[19px] font-black">🔔 Get alerts about this business</p>
      <p className="mt-1 text-[13.5px] text-gray-600">New deals and news from {name}, by email. At most once a day.</p>
      <div className="mt-3 flex gap-2">
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email" className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-[14px]" />
        <button disabled={state === "busy"} className="rounded-lg border-2 px-4 text-[14px] font-black disabled:opacity-50" style={{ borderColor: acc, color: acc }}>Get alerts</button>
      </div>
      {err && <p className="mt-2 text-[13px] font-semibold text-red-700">{err}</p>}
    </form>
  );
}
