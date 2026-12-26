"use client";

import { useEffect, useState } from "react";
import { YEAR_RULE } from "@/lib/yearly";

type Spot = { id: string; name: string; price: string; per: string; text: string; taken: boolean; year?: string };

/** Order form for a guide spot, with a live preview of the ad as visitors will see it. */
export default function AdForm({ city, guide, spots, first }: { city: string; guide: string; spots: Spot[]; first?: string }) {
  const [spot, setSpot] = useState(spots.find((s) => s.id === first && !s.taken)?.id || spots.find((s) => !s.taken)?.id || "7");
  const [business, setBusiness] = useState(""), [line, setLine] = useState(""), [pic, setPic] = useState(""), [offer, setOffer] = useState("");
  const [year, setYear] = useState(false);
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const on = spots.find((s) => s.id === spot)!, stop = spot === "stop", casino = spot === "casino", main = casino || spot === "sponsor", monthly = stop || main;
  useEffect(() => () => { if (pic) URL.revokeObjectURL(pic); }, [pic]);
  async function go(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setErr("");
    const f = new FormData(e.currentTarget); f.set("city", city); f.set("spot", spot); f.set("term", monthly && year ? "year" : "month");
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
        {monthly && on.year && <div className="cg-spots" style={{ marginTop: 12 }}>
          {([[false, "Pay every month", on.price, "a month"], [true, "Pay for the year", on.year, "a year, 3 months free"]] as [boolean, string, string, string][]).map(([y, t, p, per]) => (
            <label key={t} data-on={year === y}><input type="radio" name="termpick" checked={year === y} onChange={() => setYear(y)} /><b>{t}</b><strong>{p}<small> {per}</small></strong></label>
          ))}
        </div>}
      </fieldset>
      <fieldset>
        <legend>{stop ? "2. Describe your stop" : "2. Write your ad"}</legend>
        <label>Business name<input name="business" required maxLength={80} value={business} onChange={(e) => setBusiness(e.target.value)} autoComplete="organization" /></label>
        <label>{stop ? "Why should people stop here?" : "One line about it"}<input name="line" required minLength={8} maxLength={90} data-voice value={line} onChange={(e) => setLine(e.target.value)} placeholder={stop ? "Fresh Cuban bread, baked every morning" : "Boat tours from the Riverwalk, every day at 5pm"} /></label>
        {stop && <>
          <label>Street address<input name="address" required maxLength={120} autoComplete="street-address" placeholder="1600 E 8th Ave" /></label>
          <label>Your coupon<input name="offer" required minLength={5} maxLength={60} data-voice value={offer} onChange={(e) => setOffer(e.target.value)} placeholder="10% off lunch" /></label>
          <label>Conditions (optional)<input name="terms" maxLength={140} data-voice placeholder="One per table, Monday to Friday" /></label>
        </>}
        {casino && <>
          <label>Street address of the casino<input name="address" required maxLength={120} autoComplete="street-address" /></label>
          <label className="cg-check"><input name="licensed" type="checkbox" value="yes" required /><span>I represent a licensed casino people can walk into, not an online one.</span></label>
        </>}
        <label>Website it opens<input name="url" required maxLength={400} inputMode="url" autoComplete="url" placeholder="yourbusiness.com" /></label>
        <label>Logo or photo (optional)<input name="image" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { const f = e.target.files?.[0]; setPic(f ? URL.createObjectURL(f) : ""); }} /></label>
        <label>Email for the receipt<input name="email" type="email" required maxLength={200} autoComplete="email" /></label>
        <input name="company_fax" tabIndex={-1} autoComplete="off" aria-hidden className="cg-hp" />
      </fieldset>
      <div>
        <p className="cg-legend">How visitors will see it</p>
        <div className={`cg-ad${main ? " cg-ad-main" : ""}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {pic && <img src={pic} alt="" />}
          <span><small>{main ? `Sponsored. ${guide} Express Guide sponsor${casino ? ". 21+" : ""}` : "Sponsored"}</small><b>{business || "Your business"}</b>{line || "Your line goes here"}{stop && <><br />Coupon after the visit: {offer || "your coupon"}</>}</span><i>{stop ? "I'm here" : "Visit website"}</i>
        </div>
      </div>
      <button className="cg-pay" disabled={busy}>{busy ? "Opening the payment page…" : `Pay ${monthly && year ? `${on.year} for a year` : `${on.price}${monthly ? " a month" : ""}`} by card`}</button>
      {err && <p className="cg-err" role="alert">{err}</p>}
      <p className="cg-small">{casino ? "Your ad goes live after we approve it. " : ""}{stop ? "You must honor the coupon while your stop is live. " : ""}{monthly && year ? YEAR_RULE : monthly ? `Renews every month at ${on.price} until you cancel. You can cancel online at any time and keep the spot until the month you paid for ends.` : "One payment, no renewal."} Secure checkout by Stripe. We can decline an ad and refund it in full. <a href="/directory/terms">Terms</a></p>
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
