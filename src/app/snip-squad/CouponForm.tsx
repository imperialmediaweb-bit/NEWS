"use client";

import { useEffect, useRef, useState } from "react";
import { burst } from "@/components/deals/Motion";
import { HALF } from "@/components/deals/shape";

type F = Record<string, string>;
const NEED: Record<"reader" | "store", string[]> = { reader: ["store", "proof", "title", "where", "nick", "email", "consent"], store: ["store", "url", "title", "where", "name", "email", "consent"] };

/** The form is the coupon: each answer moves the scissors down the cut line, and sending it cuts the stub off. */
export default function CouponForm({ kind, state, cities }: { kind: "reader" | "store"; state: string; cities: string[] }) {
  const [f, setF] = useState<F>({ scope: kind === "store" ? "us" : "" }), [photo, setPhoto] = useState<File | null>(null), [busy, setBusy] = useState(false), [msg, setMsg] = useState(""), [sent, setSent] = useState(false);
  const box = useRef<HTMLDivElement>(null), reader = kind === "reader", today = new Date().toISOString().slice(0, 10);
  const has = (k: string) => k === "proof" ? !!(f.url?.trim() || photo) : k === "where" ? f.scope === "us" || f.scope === "state" || (f.scope === "city" && !!f.city) : k === "email" ? /^\S+@\S+\.\S{2,}$/.test(f.email || "") : !!f[k]?.trim();
  const need = NEED[kind], done = need.filter(has).length, p = sent ? 1 : (done / need.length) * 0.92;
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { const v = e.target.value; setF((x) => ({ ...x, [k]: v })); };
  useEffect(() => { if (sent) { burst(box.current); box.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); } }, [sent]);
  const send = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setMsg("");
    if (!has("where")) return setMsg("Tell us where the coupon works.");
    const d = new FormData(); d.set("kind", kind); Object.entries(f).forEach(([k, v]) => d.set(k, v)); d.set("website", String(new FormData(e.currentTarget).get("website") || "")); if (photo) d.set("proof", photo);
    setBusy(true);
    try {
      const r = await fetch("/api/squad", { method: "POST", body: d }), j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "It did not go through. Please try again.");
      setSent(true);
    } catch (err) { setMsg(err instanceof Error ? err.message : "It did not go through. Please try again."); }
    setBusy(false);
  };
  return (
    <div ref={box} id="bring" className={`sq-coupon ${sent ? "cut" : ""}`} style={{ "--p": p } as React.CSSProperties}>
      <div className="sq-paper">
        {sent ? <div className="sq-sent" role="status"><h2>Check your email</h2><p>We sent a link to <b>{f.email}</b>. Tap it, and our editors check the coupon. It shows only if it is real.</p><button type="button" onClick={() => { setSent(false); setPhoto(null); setF((x) => ({ scope: x.scope, city: x.city || "", nick: x.nick || "", name: x.name || "", email: x.email || "", ...(reader ? {} : { store: x.store, url: x.url }) })); }}>Send another</button></div> : (
          <form onSubmit={send}>
            <h2>{reader ? "Your coupon" : "Your store’s coupon"}</h2>
            <label>Store<input value={f.store || ""} onChange={set("store")} required maxLength={60} autoComplete="off" /></label>
            <label>{reader ? "Link to the store’s page" : "Your store’s address"}<input value={f.url || ""} onChange={set("url")} required={!reader} maxLength={500} inputMode="url" placeholder="store.com/sale" autoCapitalize="none" /></label>
            <label className="wide">The offer<input value={f.title || ""} onChange={set("title")} required minLength={6} maxLength={100} placeholder="20% off all shoes" /></label>
            {!reader && <label className="wide"><span>Conditions <i>if any</i></span><input value={f.details || ""} onChange={set("details")} maxLength={300} placeholder="Orders over $50, one per customer" /></label>}
            <label><span>Code <i>if it has one</i></span><input value={f.code || ""} onChange={set("code")} maxLength={30} autoComplete="off" autoCapitalize="characters" /></label>
            <label><span>Ends <i>if you know</i></span><input type="date" min={today} value={f.ends || ""} onChange={set("ends")} /></label>
            <fieldset className="wide"><legend>Where does it work?</legend>
              <button type="button" aria-pressed={f.scope === "us"} onClick={() => setF((x) => ({ ...x, scope: "us" }))}>All of America</button>
              {reader ? <button type="button" aria-pressed={f.scope === "city"} onClick={() => setF((x) => ({ ...x, scope: "city" }))}>One city</button>
                : <button type="button" aria-pressed={f.scope === "state"} onClick={() => setF((x) => ({ ...x, scope: "state" }))}>{state} only</button>}
              {f.scope === "city" && <select value={f.city || ""} onChange={set("city")} aria-label={`City in ${state}`} required><option value="">Pick a city</option>{cities.map((c) => <option key={c}>{c}</option>)}</select>}
            </fieldset>
            {reader && <label className="wide file"><span>Photo of the coupon <i>if you have no link</i></span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setPhoto(e.target.files?.[0] || null)} /><small>Only our editors see it. We delete it after the check. Cover any personal details.</small></label>}
            {reader ? <label>Your name on the board<input value={f.nick || ""} onChange={set("nick")} required minLength={2} maxLength={23} autoComplete="nickname" placeholder="Maria T." /></label>
              : <label>Your name<input value={f.name || ""} onChange={set("name")} required maxLength={80} autoComplete="name" /></label>}
            <label>{reader ? "Email, never shown" : "Email at your store"}<input type="email" value={f.email || ""} onChange={set("email")} required maxLength={200} autoComplete="email" /></label>
            <label className="wide tick"><input type="checkbox" checked={f.consent === "on"} onChange={(e) => { const on = e.target.checked; setF((x) => ({ ...x, consent: on ? "on" : "" })); }} required /><span>{reader ? "I am 18 or older. The coupon is real and open to everyone, and you may show it with my board name." : "I may post this for the store, and the store will honor it until it ends."}</span></label>
            <input name="website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />
            <div className="wide go"><button className="wi-btn" disabled={busy}>{busy ? "Sending" : reader ? "Bring it in" : "Send it for the check"}</button><p role="status" className={msg ? "err" : ""}>{msg || (done === need.length ? "Ready to cut." : `${need.length - done} to go`)}</p></div>
          </form>)}
      </div>
      <div className="sq-line" aria-hidden="true"><i /><span><svg key={done} viewBox="-44 -16 88 32" width="88" height="32"><defs><linearGradient id="sq-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff0b8" /><stop offset=".45" stopColor="#dda63a" /><stop offset="1" stopColor="#8a5a12" /></linearGradient></defs>
        {[1, -1].map((s) => <g key={s} transform={`scale(1 ${s})`}><g className="half"><path d={HALF} fill="url(#sq-gold)" stroke="#5e3d08" strokeWidth=".5" /><ellipse cx="29" cy="9.4" rx="11" ry="6" transform="rotate(14 29 9.4)" fill="none" stroke="url(#sq-gold)" strokeWidth="3.4" /></g></g>)}<circle r="1.5" fill="#5e3d08" /></svg></span></div>
      <div className="sq-stub" aria-hidden="true"><b>{reader ? "Snip Squad" : "Store coupon"}</b></div>
    </div>
  );
}
