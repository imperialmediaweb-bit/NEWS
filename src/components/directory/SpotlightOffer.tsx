"use client";

import { useEffect, useRef, useState } from "react";
import type { OfferData } from "@/lib/spotlight-offer";
import "./spotlight-offer.css";

const usd = (c: number) => `$${(c / 100).toFixed(0)}`;
const n = (x: number) => x.toLocaleString("en-US");
const H = 62; // one row of the list, in px

/** The town list with the owner's own row in it: the switch moves it from its real place to its place with Spotlight. */
function Climb({ d, on, setOn }: { d: OfferData; on: boolean; setOn: (v: boolean) => void }) {
  const [i, setI] = useState(() => Math.max(0, d.boards.findIndex((x) => x.free > x.spot)));
  const b = d.boards[i], pos = on ? b.spot : b.free;
  const shown = b.others.slice(0, 5), far = pos > shown.length + 1;
  const mine = far ? shown.length + 1 : pos - 1;
  const y = (k: number) => (far ? k : k < mine ? k : k + 1) * H;
  const hidden = b.total - shown.length - 1, before = pos - shown.length - 1;
  const rows = shown.length + 1 + (far || hidden > 0 ? 1 : 0);
  return (
    <div className="so-climb">
      <div className="so-tabs" role="group" aria-label="Which list">{d.boards.map((x, k) => <button type="button" key={x.place} aria-pressed={i === k} onClick={() => setI(k)}>{x.place}</button>)}</div>
      <p className="so-pos" aria-live="polite"><b key={`${i}${on}`}>#{n(pos)}</b><span>of {n(b.total)} {b.total === 1 ? d.one : d.many} in {b.place}{on ? ", with Spotlight" : ", with your free page"}</span></p>
      <div className="so-switch" role="group" aria-label="Compare">
        <button type="button" aria-pressed={!on} onClick={() => setOn(false)}>Free page</button>
        <button type="button" aria-pressed={on} onClick={() => setOn(true)}>With Spotlight</button>
      </div>
      <ol className="so-list" style={{ height: rows * H }}>
        {shown.map((r, k) => <li key={`${i}${r.name}`} style={{ transform: `translateY(${y(k)}px)` }}><b>{r.name}</b><small>{r.spot ? "Featured, sponsored" : r.rating ? `${r.rating} stars, ${r.reviews} ${r.reviews === 1 ? "review" : "reviews"}` : "No reviews yet"}</small></li>)}
        {(far || hidden > 0) && <li className="so-gap" style={{ transform: `translateY(${(far ? shown.length : shown.length + 1) * H}px)` }}>{far ? before > 0 ? `${n(before)} more before you` : "" : `and ${n(hidden)} more`}</li>}
        <li className={`so-me${on ? " on" : ""}`} style={{ transform: `translateY(${mine * H}px)` }}><b>{d.name}</b><small>{on ? "Featured, sponsored" : "Your page"}</small></li>
      </ol>
      <p className="so-note">{b.free === b.spot ? `You start first here. Pages with reviews, or with Spotlight, can pass you. With Spotlight you stay in the top group for 12 months.` : `This is the order on the site today. ${b.paid ? `${b.paid === 1 ? "One business has" : `${b.paid} businesses have`} Spotlight here and share` : "Businesses with Spotlight share"} the top.`}</p>
    </div>
  );
}

/** What one customer has to bring for the price to come back. Their number, our arithmetic, no promise. */
function Worth({ cents }: { cents: number }) {
  const [v, setV] = useState(150);
  const need = Math.ceil(cents / 100 / v);
  return (
    <div className="so-worth">
      <label htmlFor="so-worth">What does one new customer bring you? <output>${n(v)}</output></label>
      <input id="so-worth" type="range" min={10} max={1000} step={10} value={v} onChange={(e) => setV(Number(e.target.value))} />
      <p><b>{need === 1 ? "One customer" : `${need} customers`} in 12 months {need === 1 ? "pays" : "pay"} for it.</b> We can&apos;t promise how many will come.</p>
    </div>
  );
}

export default function SpotlightOffer({ k, data, from = "page", start = false }: { k: string; data?: OfferData | null; from?: "signup" | "page"; start?: boolean }) {
  const [d, setD] = useState<OfferData | null>(data || null);
  const [on, setOn] = useState(start);
  const [title, setTitle] = useState(data?.title || "");
  const [article, setArticle] = useState(data?.article || "");
  const [notes, setNotes] = useState("");
  const [ask, setAsk] = useState(!!data?.needFacts && !data?.article);
  const [edit, setEdit] = useState(false);
  const [tier, setTier] = useState<"spotlight" | "spotlight_home" | "spotlight_bundle">("spotlight");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState<"" | "draft" | "pay">("");
  const [err, setErr] = useState("");
  const paper = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (data) return;
    fetch(`/api/directory/spotlight?k=${encodeURIComponent(k)}`).then((r) => (r.ok ? r.json() : null)).then((x: OfferData | null) => { if (x && !x.already) { setD(x); setTitle(x.title); setArticle(x.article); setAsk(x.needFacts && !x.article); } }).catch(() => null);
  }, [k, data]);
  // back from the payment page with the browser's Back button: the button works again
  useEffect(() => { const f = () => setBusy(""); addEventListener("pageshow", f); return () => removeEventListener("pageshow", f); }, []);
  if (!d) return null;

  const post = (body: Record<string, string>) => fetch("/api/directory/spotlight", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ k, from, ...body }) }).then((r) => r.json()).catch(() => null);
  const draft = async () => {
    setBusy("draft"); setErr("");
    const r = await post({ action: "draft", notes });
    setBusy("");
    if (!r?.article) { if (r?.facts) setAsk(true); setErr(r?.error || "The writing assistant is busy. Try again in a minute."); return; }
    setTitle(r.title); setArticle(r.article); setAsk(false); setEdit(false);
    paper.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" });
  };
  const pay = async () => {
    setErr("");
    if (!agree) { setErr("Read the article, then tick the box."); return; }
    setBusy("pay");
    const r = await post({ action: "pay", tier, title, article, agree: "yes" });
    if (r?.url) { window.location.href = r.url; return; }
    setBusy(""); setErr(r?.error || "The payment page didn't open. Nothing was charged.");
  };
  // already first everywhere: the list has nothing to show, so the article leads
  const town = d.boards[0], climbs = d.boards.find((x) => x.free > x.spot);
  const plans = [
    ["spotlight", "Business Spotlight", "Top of your lists for 12 months, the article, a Featured label"],
    ["spotlight_home", "Spotlight and homepage", `Also 7 days on the ${d.siteName} homepage`],
    ["spotlight_bundle", "Complete package", "Also the Readers' Choice plaque and a coupon with your own code"],
  ] as const;
  const written = article.trim().length > 0;

  return (
    <section className="so" style={{ "--so-ink": d.ink, "--so-acc": d.acc } as React.CSSProperties} aria-label="Business Spotlight">
      <h2>{climbs ? `See ${d.name} at the top in ${climbs.place}` : `The story of ${d.name} in ${d.siteName}`}</h2>
      <p className="so-sub">{climbs ? `${usd(d.prices.spotlight)} once, for 12 months.` : `${usd(d.prices.spotlight)} once: the article, a Featured label and a place in the top group for 12 months.`} Your page stays free if you skip this.</p>
      {climbs && <Climb d={d} on={on} setOn={setOn} />}

      <div className="so-story">
        <div>
          <h3>An article about you in {d.siteName}</h3>
          <p>{written ? "Read it. Change anything that isn't exactly right." : "We write it from what you told us and your website. Reading it is free. You decide after."}</p>
          {(ask || (!written && notes)) && <label className="so-notes">What should people know about you?<textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={4} maxLength={2000} placeholder="What you do, since when, which towns you serve" /></label>}
          <div className="so-acts">
            <button type="button" className={written ? "so-quiet" : "so-main"} onClick={draft} disabled={!!busy}>{busy === "draft" ? "Writing, about 15 seconds" : written ? "Write another version" : "Write my article"}</button>
            {written && <button type="button" className="so-quiet" onClick={() => setEdit(!edit)}>{edit ? "Done" : "Change the text"}</button>}
            {!ask && <button type="button" className="so-link" onClick={() => setAsk(true)}>Add details</button>}
          </div>
        </div>
        <div className={`so-paper${busy === "draft" ? " wait" : ""}`} ref={paper}>
          <p className="so-mast">{d.siteName}</p>
          <p className="so-label">Sponsored</p>
          {edit ? <>
            <label>Headline<input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={140} /></label>
            <label>Article<textarea value={article} onChange={(e) => setArticle(e.target.value)} rows={14} maxLength={6000} /></label>
          </> : written ? <div className="so-text" key={article.length}><h4>{title || `${d.name}: a ${d.one} in ${d.city}`}</h4>{article.split(/\n\s*\n/).map((x, i) => <p key={i}>{x}</p>)}</div>
            : <div className="so-blank"><h4>{d.name}</h4><i /><i /><i /><i /><i /></div>}
        </div>
      </div>

      {!climbs && <p className="so-today"><b>{town.total === 1 ? `You are the only ${d.one} we list in ${d.city} today.` : `You are first of ${n(town.total)} ${d.many} in ${d.city} today.`}</b> New pages with reviews or with Spotlight can pass you. With Spotlight you stay in the top group for 12 months.</p>}

      <Worth cents={d.prices[tier]} />

      {written && <div className="so-pay">
        <fieldset><legend>Choose</legend>{plans.map(([id, name, what]) => <label key={id} className={tier === id ? "on" : ""}><input type="radio" name="so-tier" checked={tier === id} onChange={() => setTier(id)} /><span><b>{name}</b><small>{what}</small></span><strong>{usd(d.prices[id])}</strong></label>)}</fieldset>
        <label className="so-agree"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /><span>I own or manage {d.name} and the article is true. It is labelled as sponsored. I agree to the <a href="/directory/terms" target="_blank">directory terms</a>.</span></label>
        <button type="button" className="so-main so-buy" onClick={pay} disabled={!!busy}>{busy === "pay" ? "Opening the payment page" : `Get Spotlight, ${usd(d.prices[tier])} once`}</button>
        <p className="so-safe">One payment by Stripe. It does not renew. {d.live ? "You are at the top as soon as you pay" : "Your page goes live and to the top as soon as you pay"}, and the article follows within 24 hours. Full refund if we decline it, or if you ask before the article is published.</p>
      </div>}
      {err && <p className="so-err" role="alert">{err}</p>}
    </section>
  );
}
