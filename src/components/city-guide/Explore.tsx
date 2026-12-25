"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Landmark } from "@/lib/city-guides/types";
import { Scratch } from "@/components/OfferTickets";
import "@/components/partner-offers.css";

type Stop = Omit<Landmark, "look"> & { map: string };
export type Partner = { id: string; name: string; line: string; url: string; img: string | null; at: string; lat: number; lon: number; offer: string; terms: string; map: string };
type Found = { id: string | null; name: string; about: string; checked: boolean; source?: [string, string]; lang: string };
type Coupon = { id: number; title: string; biz: string; href: string; until: string };
const NEAR = 130; // meters
const meters = (a: number, b: number, c: number, d: number) => Math.hypot((a - c) * 111320, (b - d) * 111320 * Math.cos((a * Math.PI) / 180));
const RANK: Array<[number, string]> = [[12, "Captain"], [8, "First mate"], [4, "Sailor"], [1, "Deckhand"]];

/** A phone photo is several megabytes; 1024 px is plenty to recognize a building. Drawing it again also drops the location stored in the file. */
async function shrink(f: File): Promise<string> {
  // a data URL, because the site's security rules don't allow blob: pictures
  const u = await new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = no; r.readAsDataURL(f); });
  const im = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
  const k = Math.min(1, 1024 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas");
  c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
  c.getContext("2d")!.drawImage(im, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.8);
}

export default function Explore({ city, name, stops, partners, price, coupons, children }: { city: string; name: string; stops: Stop[]; partners: Partner[]; price: string; coupons: Coupon[]; children?: React.ReactNode }) {
  const [coins, setCoins] = useState<string[]>([]), [pic, setPic] = useState(""), [busy, setBusy] = useState(false), [msg, setMsg] = useState(""), [found, setFound] = useState<Found | null>(null);
  const [talking, setTalking] = useState(""), [walk, setWalk] = useState(false), [near, setNear] = useState<{ id: string; m: number } | null>(null), [walkMsg, setWalkMsg] = useState(""), [open, setOpen] = useState<Array<number | string>>([]), [here, setHere] = useState<{ id: string; text: string } | null>(null);
  const watch = useRef<number | null>(null), told = useRef(new Set<string>()), lock = useRef<{ release: () => Promise<void> } | null>(null), key = `guide-coins-${city}`;
  const [voice, setVoice] = useState(false);

  useEffect(() => {
    setVoice("speechSynthesis" in window);
    try { const s = JSON.parse(localStorage.getItem(key) || "[]"); if (Array.isArray(s)) setCoins(s.filter((x) => stops.some((y) => y.id === x) || partners.some((y) => y.id === x))); } catch { /* storage is off */ }
    return () => { if (watch.current !== null) navigator.geolocation.clearWatch(watch.current); window.speechSynthesis?.cancel(); lock.current?.release().catch(() => null); };
  }, [key, stops, partners]);
  const earn = useCallback((id: string) => setCoins((c) => { if (c.includes(id)) return c; const n = [...c, id]; try { localStorage.setItem(key, JSON.stringify(n)); } catch { /* storage is off */ } return n; }), [key]);
  const say = useCallback((id: string, text: string, lang = "en-US") => {
    const s = window.speechSynthesis; if (!s) return;
    s.cancel();
    // one sentence at a time: some phones cut a long text off after 15 seconds
    const parts = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [text];
    parts.forEach((p, i) => { const u = new SpeechSynthesisUtterance(p.trim()); u.lang = lang; u.rate = 0.96; if (i === parts.length - 1) u.onend = () => setTalking((t) => (t === id ? "" : t)); s.speak(u); });
    setTalking(id);
  }, []);
  const hush = () => { window.speechSynthesis?.cancel(); setTalking(""); };
  const listen = (id: string, text: string, lang?: string) => voice ? <button type="button" className="cg-listen" onClick={() => (talking === id ? hush() : say(id, text, lang))}>{talking === id ? "Stop" : "Listen"}</button> : null;

  async function photo(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f || busy) return;
    setBusy(true); setMsg(""); setFound(null); hush();
    const image = await shrink(f).catch(() => "");
    if (!image) { setBusy(false); setMsg("This phone can't open that photo. Try a JPG or take a new one."); return; }
    setPic(image);
    const r = await fetch("/api/city-guide/photo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ city, image, lang: navigator.language }) }).then((x) => x.json()).catch(() => null);
    setBusy(false);
    if (!r?.name) { setMsg(r?.error || "No connection. Check your internet and try again."); return; }
    setFound(r); if (r.id) earn(r.id);
  }

  function stopWalk() { if (watch.current !== null) navigator.geolocation.clearWatch(watch.current); watch.current = null; setWalk(false); setNear(null); hush(); lock.current?.release().catch(() => null); lock.current = null; }
  function startWalk() {
    if (!("geolocation" in navigator)) { setWalkMsg("This phone doesn't share its location with websites. Tap Listen on any stop below."); return; }
    setWalk(true); setWalkMsg("Finding you…");
    // iPhones only allow speech that starts from a tap, so the walk opens with a word
    say("walk", `Your ${name} walk is on.`);
    (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen").then((l) => { lock.current = l; }).catch(() => null);
    watch.current = navigator.geolocation.watchPosition((p) => {
      const { latitude, longitude, accuracy } = p.coords;
      const l = [...stops.filter((s) => s.lat !== null).map((s) => ({ id: s.id, name: s.name, lat: s.lat!, lon: s.lon!, say: `You found ${s.name}. ${s.story}` })), ...partners.map((s) => ({ id: s.id, name: s.name, lat: s.lat, lon: s.lon, say: `Sponsored stop: ${s.name}. ${s.line}. Your coupon is on the screen.` }))].map((s) => ({ s, m: meters(latitude, longitude, s.lat, s.lon) })).sort((a, b) => a.m - b.m)[0];
      if (!l) return;
      setNear({ id: l.s.id, m: Math.round(l.m) }); setWalkMsg("");
      if (accuracy < 150 && l.m < NEAR) { earn(l.s.id); if (!told.current.has(l.s.id)) { told.current.add(l.s.id); say(l.s.id, l.s.say); } }
    }, (e) => { stopWalk(); setWalkMsg(e.code === 1 ? "Location is off for this site. Turn it on in your browser, or tap Listen on any stop below." : "We can't find your location right now. Try again outdoors."); }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 });
  }
  const feet = (m: number) => (m < 400 ? `${Math.round((m * 3.281) / 50) * 50 || 50} feet` : `${(m / 1609).toFixed(1)} miles`);
  const nearStop = near && (stops.find((s) => s.id === near.id) || partners.find((s) => s.id === near.id)), mine = coins.filter((c) => stops.some((s) => s.id === c)).length, rank = RANK.find(([n]) => mine >= n)?.[1];
  /** One location reading at a partner's door; wider than the walk, because GPS drifts indoors. */
  function arrive(p: Partner) {
    if (!("geolocation" in navigator)) { setHere({ id: p.id, text: "This phone doesn't share its location with websites." }); return; }
    setHere({ id: p.id, text: "Checking where you are…" });
    navigator.geolocation.getCurrentPosition(({ coords: c }) => {
      const m = meters(c.latitude, c.longitude, p.lat, p.lon);
      if (m < 250 + Math.min(c.accuracy, 150)) { earn(p.id); setHere(null); } else setHere({ id: p.id, text: `You are ${feet(m)} away. Tap again when you get there.` });
    }, (e) => setHere({ id: p.id, text: e.code === 1 ? "Turn on location for this site in your browser, then tap again." : "We can't find your location right now. Try again by the door." }), { enableHighAccuracy: true, maximumAge: 20000, timeout: 20000 });
  }

  return (
    <>
      <section className="cg-wrap cg-photo">
        <div className="cg-lens">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {pic ? <img src={pic} alt="Your photo" data-busy={busy || undefined} /> : <p>Point at a building, a statue, a dish, a sign or a bird.</p>}
        </div>
        <div>
          <h2>What am I looking at?</h2>
          <div aria-live="polite">
            {busy ? <p className="cg-lead">Looking at your photo…</p> : found ? (
              <div className="cg-found">
                <h3>{found.name}</h3>
                <p>{found.about}</p>
                {found.checked ? <p className="cg-small">{found.id && "You earned this coin. "}Story from <a href={found.source![1]} target="_blank" rel="noopener">{found.source![0]}</a>.</p> : <p className="cg-small">This is AI&apos;s best guess from the photo, so it can be wrong.</p>}
                {listen("photo", `${found.name}. ${found.about}`, found.lang === "en" ? "en-US" : found.lang)}
              </div>
            ) : <p className="cg-lead">{msg || "Take a photo and the guide tells you what it is, in your phone's language."}</p>}
          </div>
          <div className="cg-shoot">
            <label className="cg-big">{found || msg ? "Take another photo" : "Take a photo"}<input type="file" accept="image/*" capture="environment" onChange={photo} disabled={busy} /></label>
            <label className="cg-alt">Choose one I have<input type="file" accept="image/*" onChange={photo} disabled={busy} /></label>
          </div>
          <p className="cg-small">The photo goes to an AI service to be read. We don&apos;t keep it.</p>
        </div>
      </section>

      <section className="cg-wrap">
        <div className="cg-walk">
          <div>
            <h2>Let it talk while you walk</h2>
            <p>Start the walk, put your phone where you can hear it and keep this page open. When you get close to a stop, it tells you the story and you earn the coin.</p>
            {walkMsg && <p role="status"><b>{walkMsg}</b></p>}
            {nearStop && <p role="status"><b>{near.m < NEAR ? `You are at ${nearStop.name}.` : `Closest stop: ${nearStop.name}, ${feet(near.m)} away.`}</b></p>}
          </div>
          <button type="button" className="cg-big" onClick={walk ? stopWalk : startWalk}>{walk ? "End the walk" : "Start the walk"}</button>
        </div>
      </section>

      <section className="cg-wrap" id="coins">
        <h2>The {name} coin hunt</h2>
        <p className="cg-lead">Twelve places, twelve coins. Earn one by taking a photo of the place above, or by standing there with the walk on. {mine ? <b>You have {mine} of {stops.length}. Rank: {rank}.</b> : "It's free and there is no sign-up."}</p>
        <ol className="cg-coins">
          {stops.map((s) => {
            const got = coins.includes(s.id);
            return (
              <li key={s.id} id={`stop-${s.id}`}>
                <span className="cg-coin" data-got={got || undefined} aria-label={got ? `Coin earned: ${s.coin}` : "Coin not found yet"}>{got ? s.coin : "?"}</span>
                <div>
                  <h3>{s.name}</h3>
                  <p className="cg-small">{s.lat === null ? `${s.at}. Photo only, because it moves.` : s.at}</p>
                  <p>{s.story}</p>
                  <p className="cg-small">{listen(s.id, `${s.name}. ${s.story}`)}<a href={s.map} target="_blank" rel="noopener">Directions</a><a href={s.source[1]} target="_blank" rel="noopener">Source: {s.source[0]}</a></p>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="cg-wrap" id="partners">
        {!!partners.length && <>
          <h2>Partner stops with a coupon</h2>
          <p className="cg-lead">These businesses pay to be here. Go in, tap I&apos;m here, and their coin and coupon open on your phone.</p>
          <ul className="cg-coins">{partners.map((p) => {
            const got = coins.includes(p.id);
            return (
              <li key={p.id}>
                <span className="cg-coin" data-got={got || undefined} aria-label={got ? "Coin earned" : "Coin not found yet"}>{got ? p.name.slice(0, 22) : "?"}</span>
                <div>
                  <p className="cg-small" style={{ marginTop: 0 }}><b>Sponsored</b></p>
                  <h3>{p.name}</h3>
                  <p className="cg-small">{p.at}</p>
                  <p>{p.line}</p>
                  {got ? <div className="cg-won"><div className="po-stub" data-big>{open.includes(p.id) ? <span className="po-amount"><span>{p.offer}</span></span> : <Scratch amount="" seller={p.name} onDone={() => setOpen((o) => [...o, p.id])} />}</div><p>{open.includes(p.id) ? `Show this screen before you pay.${p.terms ? ` ${p.terms.replace(/[.\s]*$/, ".")}` : ""}` : "Scratch it to see your coupon."}</p></div>
                    : <button type="button" className="cg-listen" onClick={() => arrive(p)}>I&apos;m here</button>}
                  {here?.id === p.id && <p role="status"><b>{here.text}</b></p>}
                  <p className="cg-small"><a href={p.map} target="_blank" rel="noopener">Directions</a><a href={p.url} target="_blank" rel="sponsored nofollow noopener" data-track="guide_stop">Website</a></p>
                </div>
              </li>
            );
          })}</ul>
        </>}
        <p className="cg-partner">Own a place in {name}? <a href={`/guide/${city}/advertise?spot=stop`}>Become a stop with your own coin and coupon, {price} a month</a></p>
      </section>

      {!!coupons.length && (
        <section className="cg-wrap">
          <h2>Coupons on the way</h2>
          <p className="cg-lead">From {name} businesses in our directory, the same for everyone. Scratch to see the offer.</p>
          <ul className="cg-coup">{coupons.map((c) => (
            <li key={c.id}><div className="po-stub" data-big>{open.includes(c.id) ? <a href={c.href} className="po-amount"><span>{c.title}</span></a> : <Scratch amount="" seller={c.biz} onDone={() => setOpen((o) => [...o, c.id])} />}</div><p><a href={c.href}><b>{c.biz}</b></a><span className="cg-small">Until {c.until}</span></p></li>
          ))}</ul>
        </section>
      )}
      {children}
    </>
  );
}
