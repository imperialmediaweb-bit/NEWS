"use client";
import { useState } from "react";

/** Two buttons (plaque $49 / badge $29) and an email for the receipt, then Stripe Checkout. */
export default function BuyPlaque({ slug, print, badge }: { slug: string; print: string; badge: string }) {
  const [email, setEmail] = useState(""); const [busy, setBusy] = useState(""); const [err, setErr] = useState("");
  async function buy(product: string) {
    setBusy(product); setErr("");
    const r = await fetch("/api/directory/plaque", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, product, email }) }).then((x) => x.json()).catch(() => null);
    if (r?.url) { window.location.href = r.url; return; }
    setBusy(""); setErr(r?.error || "Something went wrong. Please try again.");
  }
  return (
    <div>
      <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email (for the receipt)" autoComplete="email" data-novoice
        className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-[15px] text-white placeholder:text-white/50 focus:outline-none focus:ring-4 focus:ring-amber-300/40" />
      <button type="button" onClick={() => buy("plaque_print")} disabled={!!busy}
        className="mt-3 w-full rounded-xl px-5 py-3.5 text-[16px] font-black text-[#2a1d05] shadow-lg disabled:opacity-60" style={{ background: "linear-gradient(180deg,#f7dc8b,#d4a63a 55%,#b8861f)" }}>
        {busy === "plaque_print" ? "Opening checkout…" : `Get the award plaque · ${print}`}
      </button>
      <p className="mt-1.5 text-center text-[12.5px] text-white/60">Print-ready plaque (letter size) + digital badge for your website</p>
      <button type="button" onClick={() => buy("plaque_badge")} disabled={!!busy}
        className="mt-3 w-full rounded-xl border border-amber-300/60 px-5 py-3 text-[15px] font-bold text-amber-200 disabled:opacity-60">
        {busy === "plaque_badge" ? "Opening checkout…" : `Digital badge only · ${badge}`}
      </button>
      {err && <p className="mt-3 text-[14px] text-red-300">{err}</p>}
      <p className="mt-3 text-center text-[12px] text-white/50">One-time payment. Secure checkout by Stripe.</p>
    </div>
  );
}
