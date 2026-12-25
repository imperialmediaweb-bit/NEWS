"use client";

import { useEffect, useState } from "react";

type Spot = { id: string; name: string; price: string; per: string; text: string; taken: boolean };

/** Order form for a guide spot, with a live preview of the ad as visitors will see it. */
export default function AdForm({ city, guide, spots }: { city: string; guide: string; spots: Spot[] }) {
  const [spot, setSpot] = useState(spots.find((s) => !s.taken)?.id || "7");
  const [business, setBusiness] = useState(""), [line, setLine] = useState(""), [pic, setPic] = useState("");
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const on = spots.find((s) => s.id === spot)!;
  useEffect(() => () => { if (pic) URL.revokeObjectURL(pic); }, [pic]);
  async function go(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setErr("");
    const f = new FormData(e.currentTarget); f.set("city", city); f.set("spot", spot);
    const r = await fetch("/api/city-guide/ads", { method: "POST", body: f }).then((x) => x.json()).catch(() => null);
    if (r?.url) { window.location.href = r.url; return; }
    setBusy(false); setErr(r?.error || "No connection. Check your internet and try again.");
  }
  return (
    <form onSubmit={go} className="cg-adform">
      <fieldset>
        <legend>1. Choose your spot</legend>
        <div className="cg-spots">
          {spots.map((s) => (
            <label key={s.id} data-on={spot === s.id} data-off={s.taken}>
              <input type="radio" name="spotpick" value={s.id} checked={spot === s.id} disabled={s.taken} onChange={() => setSpot(s.id)} />
              <b>{s.name}</b><strong>{s.price}<small> {s.per}</small></strong><span>{s.taken ? "Taken right now." : s.text}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>2. Write your ad</legend>
        <label>Business name<input name="business" required maxLength={80} value={business} onChange={(e) => setBusiness(e.target.value)} autoComplete="organization" /></label>
        <label>One line about it<input name="line" required minLength={8} maxLength={90} data-voice value={line} onChange={(e) => setLine(e.target.value)} placeholder="Boat tours from the Riverwalk, every day at 5pm" /></label>
        <label>Website it opens<input name="url" required maxLength={400} inputMode="url" autoComplete="url" placeholder="yourbusiness.com" /></label>
        <label>Logo or photo (optional)<input name="image" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { const f = e.target.files?.[0]; setPic(f ? URL.createObjectURL(f) : ""); }} /></label>
        <label>Email for the receipt<input name="email" type="email" required maxLength={200} autoComplete="email" /></label>
        <input name="company_fax" tabIndex={-1} autoComplete="off" aria-hidden className="cg-hp" />
      </fieldset>
      <div>
        <p className="cg-legend">How visitors will see it</p>
        <div className={`cg-ad${spot === "sponsor" ? " cg-ad-main" : ""}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {pic && <img src={pic} alt="" />}
          <span><small>{spot === "sponsor" ? `Sponsored. ${guide} Express Guide sponsor` : "Sponsored"}</small><b>{business || "Your business"}</b>{line || "Your line goes here"}</span><i>Visit website</i>
        </div>
      </div>
      <button className="cg-pay" disabled={busy}>{busy ? "Opening the payment page…" : `Pay ${on.price}${spot === "sponsor" ? " a month" : ""} by card`}</button>
      {err && <p className="cg-err" role="alert">{err}</p>}
      <p className="cg-small">{spot === "sponsor" ? `Renews every month at ${on.price} until you cancel. You can cancel online at any time and keep the spot until the month you paid for ends.` : "One payment, no renewal."} Secure checkout by Stripe. We can decline an ad and refund it in full. <a href="/directory/terms">Terms</a></p>
    </form>
  );
}

export function CancelSponsor({ session }: { session: string }) {
  const [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  async function stop() {
    if (!confirm("Stop the monthly renewal? Your spot stays until the end of the month you paid for.")) return;
    setBusy(true);
    const f = new FormData(); f.set("action", "cancel"); f.set("session", session);
    const r = await fetch("/api/city-guide/ads", { method: "POST", body: f }).then((x) => x.json()).catch(() => null);
    setBusy(false);
    setMsg(r?.ok ? `Renewal stopped.${r.until ? ` Your spot stays until ${new Date(r.until * 1000).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}.` : ""}` : r?.error || "No connection. Check your internet and try again.");
  }
  return msg.startsWith("Renewal stopped") ? <p role="status"><b>{msg}</b></p> : <><button type="button" className="cg-cancel" onClick={stop} disabled={busy}>Stop the monthly renewal</button>{msg && <p className="cg-err" role="alert">{msg}</p>}</>;
}
