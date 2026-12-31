"use client";

import { copyText } from "@/components/deals/CopyCode";
import { useEffect, useRef, useState } from "react";
import type { OfferCard } from "@/lib/offer-card";

const REL = "sponsored nofollow noopener";
const unpack = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));
const post = (b: object) => fetch("/api/partner-offers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) });
const store = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };

function endsText(ends: string, now: number) {
  const days = Math.floor((Date.parse(ends) - now) / 86400000);
  return days < 1 ? "Ends within a day" : days <= 7 ? `Ends in ${days} ${days === 1 ? "day" : "days"}` : `Until ${new Date(ends).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "America/New_York" })}`;
}

/** Scratch with a finger or the mouse; a plain tap, Enter or Space uncovers it at once. Everybody gets the same offer, so nothing here is a prize. */
export function Scratch({ amount, seller, onDone }: { amount: string; seller: string; onDone: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null), last = useRef<[number, number] | null>(null), moved = useRef(0), done = useRef(false);
  useEffect(() => {
    const c = cv.current, x = c?.getContext("2d"); if (!c || !x) return;
    const w = c.offsetWidth, h = c.offsetHeight, d = Math.min(2, window.devicePixelRatio || 1);
    c.width = w * d; c.height = h * d; x.scale(d, d);
    const g = x.createLinearGradient(0, 0, w, h); ["#c98f2b", "#f3d583", "#d9a441", "#f7e1a0", "#c08522"].forEach((k, i) => g.addColorStop(i / 4, k));
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.strokeStyle = "rgba(255,255,255,.28)"; x.lineWidth = 1.5; for (let i = -h; i < w; i += 8) { x.beginPath(); x.moveTo(i, h); x.lineTo(i + h, 0); x.stroke(); }
    x.fillStyle = "#3a2503"; x.textAlign = "center"; x.font = "700 19px system-ui, sans-serif"; x.fillText("Scratch", w / 2, h / 2 - 4); x.font = "400 15px system-ui, sans-serif"; x.fillText("to see how much", w / 2, h / 2 + 17);
    x.globalCompositeOperation = "destination-out"; x.strokeStyle = "#000"; x.lineCap = "round"; x.lineWidth = 30;
  }, []);
  const finish = () => { if (!done.current) { done.current = true; onDone(); } };
  const pos = (e: React.PointerEvent): [number, number] => { const r = cv.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function cleared() {
    const c = cv.current!, a = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data; let n = 0, t = 0;
    for (let i = 3; i < a.length; i += 160) { t++; if (a[i] < 40) n++; }
    return n / t;
  }
  function move(e: React.PointerEvent) {
    if (!last.current) return;
    const x = cv.current?.getContext("2d"), p = pos(e); if (!x) return;
    x.beginPath(); x.moveTo(...last.current); x.lineTo(...p); x.stroke();
    moved.current += Math.hypot(p[0] - last.current[0], p[1] - last.current[1]); last.current = p;
    if (moved.current > 160 && cleared() > 0.5) finish();
  }
  return (
    <button type="button" className="po-scratch" aria-label={`Uncover the discount from ${seller}`}
      onPointerDown={(e) => { last.current = pos(e); moved.current = 0; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* not supported */ } }}
      onPointerMove={move} onPointerUp={() => { last.current = null; }} onPointerCancel={() => { last.current = null; }}
      onClick={() => { if (moved.current < 12) finish(); }}>
      <span aria-hidden="true">{amount}</span><canvas ref={cv} aria-hidden="true" />
    </button>
  );
}

function Ticket({ o }: { o: OfferCard }) {
  const [open, setOpen] = useState(false), [flash, setFlash] = useState(false), [copied, setCopied] = useState(false), [vote, setVote] = useState<string | null>(null), [now, setNow] = useState(0), [seen, setSeen] = useState(false), [shine, setShine] = useState(false);
  const key = `po-${o.id}`, code = o.pack && open ? unpack(o.pack) : "";
  useEffect(() => { setNow(Date.now()); if (o.pack && store.get(key) === o.pack) setOpen(true); if (o.hidden && store.get(`${key}-s`) === o.hidden.amount) setSeen(true); setVote(store.get(`${key}-v`)); }, [key, o.pack, o.hidden]);

  const copy = () => { if (o.pack) { copyText(unpack(o.pack)); setCopied(true); } };
  // the link itself opens the seller; this only uncovers the code. The seller's tab covers ours, so the foil waits until the reader is back.
  function uncover() {
    if (!o.pack) return;
    copy(); store.set(key, o.pack);
    const run = () => { setFlash(true); setOpen(true); };
    setTimeout(() => {
      if (!document.hidden) return run();
      const back = () => { if (!document.hidden) { document.removeEventListener("visibilitychange", back); setTimeout(run, 250); } };
      document.addEventListener("visibilitychange", back);
    }, 200);
  }
  const scratched = () => { setSeen(true); setShine(true); if (o.hidden) store.set(`${key}-s`, o.hidden.amount); };
  const ready = !o.hidden || seen, amount = o.hidden && now > 0 ? unpack(o.hidden.amount) : "";
  const say = (worked: boolean) => { setVote(worked ? "y" : "n"); store.set(`${key}-v`, worked ? "y" : "n"); post({ mode: "vote", id: o.id, worked }).catch(() => null); };

  return (
    <article className="po-ticket">
      <div className="po-stub" data-big={!!o.hidden || undefined}>
        {!o.hidden ? <span>{o.stub}</span> : seen ? <span className="po-amount" data-flash={shine || undefined} aria-live="polite">{amount}</span> : now > 0 && <Scratch amount={amount} seller={o.seller} onDone={scratched} />}
      </div>
      <div className="po-body">
        {o.why && <p className="po-why">{o.why}</p>}
        <h4>{!o.hidden ? o.title : seen ? unpack(o.hidden.title) : <>{o.hidden.before}<i className="po-blank"><span>hidden discount</span></i>{o.hidden.after}</>}</h4>
        <p className="po-meta">{o.seller}{o.ends && now > 0 && <>, <span>{endsText(o.ends, now).replace(/^./, (c) => c.toLowerCase())}</span></>}</p>
        {o.proof && <p className="po-meta">{o.proof}</p>}
        {!ready ? <p className="po-hint">Scratch the gold to see the discount, then get {o.pack ? "the code" : "the offer"}. It is the same for every reader.</p>
          : !o.pack ? <a className="po-open" href={o.url} target="_blank" rel={REL} data-track="partner_offer">Open the offer at {o.seller}</a>
          : !open ? (
            <a className="po-foil" href={o.url} target="_blank" rel={REL} data-track="partner_offer" onClick={uncover} onAuxClick={(e) => { if (e.button === 1) uncover(); }}>
              <b>Get the code</b><span>and open {o.seller}</span>
            </a>
          ) : (
            <div aria-live="polite">
              <a className="po-code" href={o.url} target="_blank" rel={REL} data-track="partner_offer" onClick={copy} data-flash={flash || undefined}><b>{code}</b><span>{copied ? "Copied" : "Copy and open"}</span></a>
              <p className="po-meta">{copied ? "Copied. Paste" : "Paste"} it at checkout at <a href={o.url} target="_blank" rel={REL} data-track="partner_offer">{o.seller}</a>.</p>
              <p className="po-vote">{vote ? "Thanks, that helps the next reader." : <>Did it work? <button type="button" onClick={() => say(true)}>Yes</button> <button type="button" onClick={() => say(false)}>No</button></>}</p>
            </div>
          )}
      </div>
    </article>
  );
}

export default function OfferTickets({ offers, links, city, page, finder }: { offers: OfferCard[]; links: Array<{ id: string; seller: string; url: string }>; city: string; page: string; finder: boolean }) {
  const [q, setQ] = useState(""), [busy, setBusy] = useState(false), [picks, setPicks] = useState<OfferCard[] | null>(null), [msg, setMsg] = useState("");
  async function find(e: React.FormEvent) {
    e.preventDefault();
    if (busy || q.trim().length < 3) return;
    setBusy(true); setMsg("");
    const r = await post({ mode: "pick", city, page, q }).then((x) => x.json()).catch(() => null);
    setBusy(false);
    if (!r || r.error) { setPicks(null); setMsg(r?.error || "No connection. All offers are below."); }
    else if (!r.picks.length) { setPicks(null); setMsg("None of today's offers fits that trip, so we won't push one. Everything we have is below."); }
    else setPicks(r.picks);
  }
  return (
    <>
      {finder && (
        <form className="po-find" onSubmit={find}>
          <label htmlFor="po-q">Tell us your trip. AI picks the offer that fits, or says that none does.</label>
          <div><input id="po-q" value={q} onChange={(e) => setQ(e.target.value)} maxLength={300} placeholder="Two adults, flying in Friday, leaving the car at the airport" /><button disabled={busy || q.trim().length < 3}>{busy ? "Looking…" : "Find my offer"}</button></div>
        </form>
      )}
      <div aria-live="polite">
        {msg && <p className="po-msg">{msg}</p>}
        {picks && <p className="po-msg">Picked for your trip. <button type="button" onClick={() => setPicks(null)}>Show all offers</button></p>}
      </div>
      {!!(picks || offers).length && <div className="po-grid">{(picks || offers).map((o) => <Ticket key={o.id} o={o} />)}</div>}
      {!picks && !!links.length && <p className="po-links">Check prices at {links.map((o, i) => <span key={o.id}>{i > 0 && ", "}<a href={o.url} target="_blank" rel={REL} data-track="partner_offer">{o.seller}</a></span>)}</p>}
    </>
  );
}
