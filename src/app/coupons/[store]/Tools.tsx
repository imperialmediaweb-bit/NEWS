"use client";
import { copyText } from "@/components/deals/CopyCode";
import { useEffect, useRef, useState } from "react";
import { burst } from "@/components/deals/Motion";
import type { City, Tool } from "@/lib/deals/partners";

const usd = (x: number) => x.toLocaleString("en-US", { style: "currency", currency: "USD" });
const num = (x: string) => Math.max(0, parseFloat(x.replace(",", ".")) || 0);
type Offer = { title: string; code: string | null; href: string; rel: string } | null;

/** The partner's own object: press it, it opens, and today's offer comes out. The offer is also plain text on the page. */
export function Reveal({ slug, name, open, alt, offer, shop, rel }: { slug: string; name: string; open: string; alt: [string, string]; offer: Offer; shop: string; rel: string }) {
  const [on, setOn] = useState(false), [shake, setShake] = useState(false), [ready, setReady] = useState(false), [copied, setCopied] = useState(false), ref = useRef<HTMLDivElement>(null);
  const src = (s: string) => ({ src: `/deals/p/${slug}-${s}.webp`, srcSet: `/deals/p/${slug}-${s}-m.webp 560w, /deals/p/${slug}-${s}.webp 900w`, sizes: "(max-width: 960px) 92vw, 540px" });
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const go = () => {
    setReady(true);
    if (still()) return setOn(true);
    setShake(true); navigator.vibrate?.([18, 50, 18, 50, 36]);
    setTimeout(() => { setShake(false); setOn(true); }, 620);
  };
  const tilt = (e: React.PointerEvent) => {
    const el = ref.current; if (!el || e.pointerType !== "mouse" || still()) return;
    const b = el.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - 0.5, y = (e.clientY - b.top) / b.height - 0.5;
    el.style.setProperty("--rx", `${-y * 9}deg`); el.style.setProperty("--ry", `${x * 11}deg`);
  };
  const flat = () => { ref.current?.style.setProperty("--rx", "0deg"); ref.current?.style.setProperty("--ry", "0deg"); };
  useEffect(() => { if (on) burst(ref.current); }, [on]);
  const copy = () => { copyText(offer?.code || ""); setCopied(true); setTimeout(() => setCopied(false), 60000); };
  return (
    <div ref={ref} className={`pp-stage${on ? " on" : ""}${shake ? " shake" : ""}`} onPointerEnter={() => setReady(true)} onPointerMove={tilt} onPointerLeave={flat}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img {...src("a")} alt={alt[0]} width={900} height={900} fetchPriority="high" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {ready && <img className="b" {...src("b")} alt={on ? alt[1] : ""} width={900} height={900} />}
      <i className="pp-light" aria-hidden />
      {!on && <button type="button" className="pp-open" onClick={go} disabled={shake}><span>{open}</span></button>}
      <div className="pp-ticket" aria-live="polite">{on && <>
        <b>{offer ? offer.title : `No ${name} code today`}</b>
        {offer?.code ? <a className="code" href={offer.href || shop} rel={offer.rel || rel} target="_blank" data-track="partner_offer" onClick={copy}><code>{offer.code}</code><span>{copied ? "Copied" : "Copy and open"}</span></a> : <span>{offer ? "No code needed" : "See the ways to save below"}</span>}
        <a href={offer?.href || shop} rel={offer?.rel || rel} target="_blank" data-track="partner_offer" onClick={() => offer?.code && copy()}>Go to {name}</a>
      </>}</div>
    </div>
  );
}

const NO_WINE = ["Arizona", "Indiana", "Kentucky", "Michigan", "Mississippi", "North Dakota", "Tennessee", "Utah"];
const ZONES: Array<[string, string]> = [["Eastern", "America/New_York"], ["Central", "America/Chicago"], ["Mountain", "America/Denver"], ["Pacific", "America/Los_Angeles"], ["Alaska", "America/Anchorage"], ["Hawaii", "Pacific/Honolulu"]];
const Row = ({ a, b, sum }: { a: string; b: string; sum?: boolean }) => <div className={sum ? "sum" : undefined}><dt>{a}</dt><dd>{b}</dd></div>;
const Say = ({ ok, children }: { ok: boolean; children: React.ReactNode }) => <p className={`pp-say ${ok ? "yes" : "no"}`} role="status">{children}</p>;

function Pass({ cities }: { cities: City[] }) {
  const [at, setAt] = useState(0), [pk, setPk] = useState(0), [ad, setAd] = useState(2), [ch, setCh] = useState(1);
  const x = cities[at], k = x.packs[pk], parks = x.packs.flatMap((p) => p.fixed);
  const start = (c: City, i: number) => { const p = c.packs[i], all = c.packs.flatMap((q) => q.fixed); return [...p.fixed, ...c.places.map(([n]) => n).filter((n) => !all.includes(n))].slice(0, p.n); };
  const [on, setOn] = useState<string[]>(() => start(cities[0], 0));
  const move = (c: number, p: number) => { setAt(c); setPk(p); setOn(start(cities[c], p)); };
  const list = x.places.filter(([n]) => k.fixed.includes(n) || !parks.includes(n)), sel = list.filter(([n]) => on.includes(n));
  const single = sel.reduce((s, [, a, c]) => s + a * ad + c * ch, 0), pass = (k.adult + x.fee) * ad + (k.child + x.fee) * ch, full = on.length >= k.n;
  const step = (label: string, v: number, set: (n: number) => void) => <div className="pp-step"><span>{label}</span><button type="button" aria-label={`One less: ${label}`} disabled={v < 1} onClick={() => set(v - 1)}>−</button><output>{v}</output><button type="button" aria-label={`One more: ${label}`} disabled={v > 9} onClick={() => set(v + 1)}>+</button></div>;
  return (
    <div className="pp-pass">
      <div>
        {cities.length > 1 && <label className="pp-l">City<select value={at} onChange={(e) => move(+e.target.value, 0)}>{cities.map((c, i) => <option key={c.key} value={i}>{c.name}</option>)}</select></label>}
        {x.packs.length > 1 && <label className="pp-l">Pass<select value={pk} onChange={(e) => move(at, +e.target.value)}>{x.packs.map((p, i) => <option key={p.label} value={i}>{p.label}</option>)}</select></label>}
        <fieldset><legend>Pick up to {k.n} places</legend>{list.map(([n, a, c]) => {
          const is = on.includes(n);
          return <label key={n} className={is ? "on" : undefined}><input type="checkbox" checked={is} disabled={!is && full} onChange={() => setOn(is ? on.filter((y) => y !== n) : [...on, n])} /><span>{n}</span><small>{usd(a)}{ch > 0 && ` / ${c ? usd(c) : "free"}`}</small></label>;
        })}</fieldset>
      </div>
      <div className="cp-receipt">
        <p className="t">{x.name}</p>
        {step("Adults", ad, setAd)}{step(`Children ${x.ages}`, ch, setCh)}
        <dl aria-live="polite"><Row a={`Single tickets, ${sel.length} ${sel.length === 1 ? "place" : "places"}`} b={usd(single)} /><Row a={`CityPASS${x.fee ? " with fee" : ""}`} b={usd(pass)} />
          {ad + ch > 0 && sel.length > 0 && <Row sum a={pass < single ? "The pass saves" : "Single tickets save"} b={usd(Math.abs(single - pass))} />}</dl>
        <small>Single tickets at the highest box office price, as CityPASS lists it. A place’s own site can be cheaper.{x.tax && " Tax is extra."}</small>
      </div>
    </div>
  );
}

function Cost({ slug, states, percent, home }: { slug: string; states: Array<[string, number]>; percent: number; home: string }) {
  const [st, setSt] = useState(home), [p, setP] = useState(slug === "aosom" ? "150" : "40"), [c, setC] = useState(String(percent));
  const rate = states.find(([n]) => n === st)?.[1] ?? 0, net = num(p) * (1 - Math.min(100, num(c)) / 100), tax = (net * rate) / 100, a = slug === "aosom", far = a && (st === "Alaska" || st === "Hawaii"), left = 50 - net;
  return (
    <form className="cp-receipt" onSubmit={(e) => e.preventDefault()}>
      <label>State<select value={st} onChange={(e) => setSt(e.target.value)}>{states.map(([n]) => <option key={n}>{n}</option>)}</select></label>
      <label>Price<input inputMode="decimal" value={p} onChange={(e) => setP(e.target.value)} /></label>
      <label>Code, % off<input inputMode="decimal" value={c} onChange={(e) => setC(e.target.value)} /></label>
      {a ? <Say ok={!far}>{far ? `Aosom does not ship to ${st}.` : `Aosom ships to ${st}.`}</Say> : <Say ok={left < 0}>{left < 0 ? "Shipping is free." : `Spend ${usd(left + 0.01)} more for free shipping.`}</Say>}
      {!far && <dl aria-live="polite"><Row a="After the code" b={usd(net)} /><Row a={`Sales tax, about ${Number(rate.toFixed(2))}%`} b={usd(tax)} /><Row sum a={a || left < 0 ? "You pay" : "Before shipping"} b={usd(net + tax)} /></dl>}
      <small>An estimate with the state’s average rate. The store’s checkout has the final number.</small>
    </form>
  );
}

function Wine({ states, home }: { states: Array<[string, number]>; home: string }) {
  const [st, setSt] = useState(home), [k, setK] = useState("wine"), no = (k === "wine" && NO_WINE.includes(st)) || (k === "fruit" && st === "California"), air = st === "Alaska" || st === "Hawaii";
  return (
    <form className="cp-receipt" onSubmit={(e) => e.preventDefault()}>
      <label>Deliver to<select value={st} onChange={(e) => setSt(e.target.value)}>{states.map(([n]) => <option key={n}>{n}</option>)}</select></label>
      <label>In the basket<select value={k} onChange={(e) => setK(e.target.value)}><option value="wine">Wine</option><option value="fruit">Fresh fruit, no wine</option><option value="other">Other food, no wine</option></select></label>
      <Say ok={!no}>{no ? `${k === "wine" ? "Wine" : "Fresh fruit"} cannot go to ${st}.` : `Yes, it can go to ${st}.`}</Say>
      <ul>{no ? <li>Pick {k === "wine" ? "a basket without alcohol" : "a basket with other food"} instead.</li> : <>{k === "wine" && <li>Someone 21 or older has to sign.</li>}{air && <li>By express only.</li>}<li>{st === "New Jersey" ? "New Jersey sales tax is added." : "The store says it adds no sales tax for this state."}</li></>}</ul>
      <small>The store’s list of states can change. Check the basket’s own page too.</small>
    </form>
  );
}

function Choc() {
  const [p, setP] = useState("61.46"), [n, setN] = useState("1"), q = Math.max(1, Math.round(num(n))), goods = num(p) * q, ship = 21.2 + 1.59 * q, duty = goods * 0.1;
  return (
    <form className="cp-receipt" onSubmit={(e) => e.preventDefault()}>
      <label>Price of one box<input inputMode="decimal" value={p} onChange={(e) => setP(e.target.value)} /></label>
      <label>Boxes, one address<input inputMode="numeric" value={n} onChange={(e) => setN(e.target.value)} /></label>
      <dl aria-live="polite"><Row a="Chocolates" b={usd(goods)} /><Row a="Shipping and gift fee" b={usd(ship)} /><Row a="Customs, 10%" b={usd(duty)} /><Row sum a="Delivered" b={usd(goods + ship + duty)} /></dl>
      <small>An estimate for a U.S. address. The store’s checkout has the final number.</small>
    </form>
  );
}

function Flowers() {
  const [z, setZ] = useState(ZONES[0][1]), [now, setNow] = useState<Date | null>(null);
  useEffect(() => { setNow(new Date()); const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t); }, []);
  let say: React.ReactNode = null, ok = true;
  if (now) {
    const f = new Intl.DateTimeFormat("en-US", { timeZone: z, weekday: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now), g = (t: string) => f.find((x) => x.type === t)?.value || "";
    const day = g("weekday"), cut = day === "Saturday" ? 13 : day === "Sunday" ? 11 : 15, left = cut * 60 - (+g("hour") * 60 + +g("minute")), h = Math.floor(left / 60);
    ok = left > 0; say = ok ? `Yes. ${h ? `${h} h ` : ""}${left % 60} min left to order for today.` : `Today’s cutoff has passed. It is ${day} there, and the limit was ${cut > 12 ? cut - 12 : cut} ${cut > 12 ? "p.m." : "a.m."}`;
  }
  return (
    <form className="cp-receipt" onSubmit={(e) => e.preventDefault()}>
      <label>Time zone<select value={z} onChange={(e) => setZ(e.target.value)}>{ZONES.map(([n, v]) => <option key={v} value={v}>{n}</option>)}</select></label>
      <Say ok={ok}>{say || "Order by 3 p.m. on weekdays."}</Say>
      <dl><Row a="Monday to Friday" b="3 p.m." /><Row a="Saturday" b="1 p.m." /><Row a="Sunday" b="11 a.m." /></dl>
      <small>Holidays can be different. The store shows the first day it can deliver each bouquet.</small>
    </form>
  );
}

function Cancel({ hours, what }: { hours: number; what: string }) {
  const [d, setD] = useState(""), [t, setT] = useState("10:00"), at = d ? new Date(`${d}T${t || "00:00"}`) : null, lim = at && !isNaN(+at) ? new Date(+at - hours * 3600000) : null, late = !!lim && +lim < Date.now();
  return (
    <form className="cp-receipt" onSubmit={(e) => e.preventDefault()}>
      <label>{what}<input type="date" value={d} onChange={(e) => setD(e.target.value)} /></label>
      <label>Hour<input type="time" value={t} onChange={(e) => setT(e.target.value)} /></label>
      <Say ok={!late}>{!lim ? `Pick a date to see the last moment, ${hours} hours before.` : late ? "The free cancellation time has passed." : `Cancel before ${lim.toLocaleString("en-US", { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" })}.`}</Say>
      <small>Local time at the place. Your own booking page has the exact rule.</small>
    </form>
  );
}

const FARES: Array<[string, number, number]> = [["LaGuardia (LGA)", 49, 54], ["Newark (EWR)", 62, 67], ["JFK", 64, 69]];
function Fare() {
  const [a, setA] = useState(2), [back, setBack] = useState(false), f = FARES[a][back ? 2 : 1];
  return (
    <form className="cp-receipt" onSubmit={(e) => e.preventDefault()}>
      <label>Airport<select value={a} onChange={(e) => setA(+e.target.value)}>{FARES.map(([n], i) => <option key={n} value={i}>{n}</option>)}</select></label>
      <label>Direction<select value={back ? "b" : "a"} onChange={(e) => setBack(e.target.value === "b")}><option value="a">To the airport</option><option value="b">From the airport</option></select></label>
      <dl aria-live="polite"><Row a="Starting fare" b={usd(f)} /><Row a="App credit" b="−$6.00" /><Row sum a="From" b={usd(f - 6)} /></dl>
      <small>Before tolls and tip. The address and the hour change the fare.</small>
    </form>
  );
}

export default function ToolBox({ tool, slug, states, percent, home, cities }: { tool: Tool; slug: string; states: Array<[string, number]>; percent: number; home: string; cities: City[] }) {
  if (tool === "pass") return <Pass cities={cities} />;
  if (tool === "cost") return <Cost slug={slug} states={states} percent={percent} home={home} />;
  if (tool === "wine") return <Wine states={states} home={home} />;
  if (tool === "choc") return <Choc />;
  if (tool === "flowers") return <Flowers />;
  if (tool === "fare") return <Fare />;
  return <Cancel hours={slug === "getyourguide" ? 24 : 48} what={slug === "getyourguide" ? "Day of the tour" : "Pickup day"} />;
}
