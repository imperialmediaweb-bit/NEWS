"use client";

import { useEffect, useState } from "react";
import { usdYear, YEAR_RULE } from "@/lib/yearly";

type Svc = { name: string; minutes: number; price?: string };
type Booking = { name: string; day: string; time: string; service: string | null; status: string; token: string };

/** Owner dashboard: switch on the AI Assistant, set services and greeting, copy the website code, see bookings. */
export default function AssistantPanel({ token, businessId, slug, domain, acc, active, hasHours, initial, greeting0, bookings, feedKey, ical0, proOn = false }: {
  token: string; businessId: number; slug: string; domain: string; acc: string; active: boolean; hasHours: boolean; initial: Svc[]; greeting0: string; bookings: Booking[]; feedKey: string; ical0: string; proOn?: boolean;
}) {
  const [svcs, setSvcs] = useState<Svc[]>(initial.length ? initial : [{ name: "", minutes: 30, price: "" }]);
  const [greeting, setGreeting] = useState(greeting0);
  const [ical, setIcal] = useState(ical0);
  const [list, setList] = useState<Booking[]>(bookings);
  const feed = `https://${domain}/api/directory/assistant/calendar?k=${feedKey}`;
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const code = `<script src="https://${domain}/api/directory/assistant-widget?b=${slug}" async></script>`;
  const post = (body: object) => fetch("/api/directory/assistant-owner", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, business_id: businessId, ...body }) }).then((r) => r.json()).catch(() => null);
  // the dashboard page can sit in an edge cache: the bookings list is read fresh
  useEffect(() => {
    if (active) post({ action: "bookings" }).then((r) => { if (r?.bookings) setList(r.bookings); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
  async function save() { setBusy(true); const r = await post({ action: "save", services: svcs, greeting, ical_url: ical }); setBusy(false); setMsg(r?.ok ? "Saved." : r?.error || "Could not save."); }
  async function buy(bundle: boolean, term: "month" | "year") { setBusy(true); const r = await post({ action: bundle ? "bundle" : "checkout", term }); if (r?.url) { location.href = r.url; return; } setBusy(false); setMsg(r?.error || "Something went wrong."); }
  const input = "rounded-lg border border-gray-300 px-2.5 py-1.5 text-[14px]";
  return (
    <section id="assistant" className="mt-6 scroll-mt-24 rounded-xl bg-white p-5 shadow-sm">
      <p className="text-[18px] font-black">✨ AI Assistant {active && <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[12px] text-emerald-800">ON</span>}</p>
      <p className="mt-1 text-[14px] text-gray-600">Answers your customers 24/7 from your listing, in English and Spanish, and takes appointment requests inside your opening hours. You confirm each one with one click by email. Put it on your own website with one line of code.</p>
      {!active ? (
        <>
          <ul className="mt-3 list-disc pl-5 text-[14px] text-gray-700"><li>Never miss a customer at night or on weekends</li><li>Online booking with your services and prices</li><li>Works on your listing and on your own website</li></ul>
          {!hasHours && <p className="mt-2 text-[13.5px] text-amber-700">Add your opening hours to your listing so customers can book times.</p>}
          {([...(proOn ? [] : [["Pro + Assistant", 1500, true]]), [proOn ? "AI Assistant" : "Assistant only", 900, false]] as [string, number, boolean][]).map(([name, cents, both]) => (
            <div key={name} className="mt-3 flex flex-wrap items-center gap-2">
              <b className="w-full text-[16px] sm:w-[150px]">{name}</b>
              <button onClick={() => buy(both, "year")} disabled={busy} className="rounded-full px-5 py-2 text-[15px] font-black text-white disabled:opacity-50" style={{ background: acc }}>{usdYear(cents)} a year, 3 months free</button>
              <button onClick={() => buy(both, "month")} disabled={busy} className="rounded-full border-2 border-gray-900 px-5 py-2 text-[15px] font-bold disabled:opacity-50">${cents / 100} a month</button>
            </div>
          ))}
          <p className="mt-2 text-[14px] text-gray-600">Monthly: cancel any time. Yearly: {YEAR_RULE.charAt(0).toLowerCase() + YEAR_RULE.slice(1)}</p>
          {!proOn && <p className="mt-1 text-[12.5px] text-gray-500">Pro + Assistant adds the ✓ Verified mark, a full profile, a “Book online” button and ready-written review replies.</p>}
        </>
      ) : (
        <>
          <p className="mt-4 text-[14px] font-bold">Your services <span className="font-normal text-gray-500">(customers pick one when booking)</span></p>
          <div className="mt-2 space-y-2">{svcs.map((s, i) => (
            <div key={i} className="flex flex-wrap gap-2">
              <input placeholder="Service, e.g. Consultation" value={s.name} maxLength={60} onChange={(e) => setSvcs(svcs.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} className={`${input} min-w-0 flex-1`} />
              <select value={s.minutes} onChange={(e) => setSvcs(svcs.map((x, j) => (j === i ? { ...x, minutes: Number(e.target.value) } : x)))} className={input}>{[15, 30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m} min</option>)}</select>
              <input placeholder="Price (optional)" value={s.price || ""} maxLength={30} onChange={(e) => setSvcs(svcs.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))} className={`${input} w-32`} />
              <button onClick={() => setSvcs(svcs.filter((_, j) => j !== i))} className="text-[13px] text-gray-500 underline">remove</button>
            </div>
          ))}</div>
          <button onClick={() => setSvcs([...svcs, { name: "", minutes: 30, price: "" }])} className="mt-2 text-[13.5px] font-bold underline">+ Add a service</button>
          <label className="mt-3 block text-[14px] font-bold">Greeting <input value={greeting} maxLength={200} onChange={(e) => setGreeting(e.target.value)} placeholder="Hi! How can we help you today?" className={`${input} mt-1 block w-full font-normal`} /></label>
          <button onClick={save} disabled={busy} className="mt-3 rounded-full px-5 py-2 text-[14px] font-black text-white disabled:opacity-50" style={{ background: acc }}>Save</button>
          <p className="mt-5 text-[14px] font-bold">📆 Calendar sync</p>
          <p className="text-[13px] text-gray-600"><b>1. Your bookings in your calendar.</b> Every request and confirmed visit appears in Google Calendar, Apple Calendar or Outlook by itself.</p>
          {feedKey ? <div className="mt-1 flex flex-wrap gap-2">
            <a href={`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(feed.replace(/^https:/, "webcal:"))}`} target="_blank" rel="noopener" className="rounded-full px-4 py-1.5 text-[13px] font-bold text-white" style={{ background: acc }}>Add to Google Calendar</a>
            <a href={feed.replace(/^https:/, "webcal:")} className="rounded-full border border-gray-300 px-4 py-1.5 text-[13px] font-bold">Apple / Outlook</a>
            <button onClick={() => { navigator.clipboard?.writeText(feed); setMsg("Calendar link copied."); }} className="rounded-full border border-gray-300 px-4 py-1.5 text-[13px] font-bold">Copy link</button>
          </div> : <p className="text-[13px] text-gray-500">Save once to get your calendar link.</p>}
          <p className="mt-3 text-[13px] text-gray-600"><b>2. Busy times from your calendar.</b> Paste your calendar&apos;s private iCal link and the assistant won&apos;t offer times when you&apos;re busy. Google Calendar: Settings › click your calendar › “Secret address in iCal format”.</p>
          <input value={ical} onChange={(e) => setIcal(e.target.value)} placeholder="https://calendar.google.com/calendar/ical/…/basic.ics" className={`${input} mt-1 block w-full`} />
          <button onClick={save} disabled={busy} className="mt-2 rounded-full px-5 py-2 text-[14px] font-black text-white disabled:opacity-50" style={{ background: acc }}>Save</button>
          <p className="mt-5 text-[14px] font-bold">Put it on your website</p>
          <p className="text-[13px] text-gray-600">Paste this line before &lt;/body&gt; (WordPress: a “Custom HTML” block or your theme footer; Wix: Settings › Custom Code; Squarespace: Settings › Code Injection; Shopify: theme.liquid). A chat button appears in the corner.</p>
          <div className="mt-2 flex gap-2"><code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-lg bg-gray-100 px-3 py-2 text-[12.5px]">{code}</code><button onClick={() => { navigator.clipboard?.writeText(code); setMsg("Code copied."); }} className="rounded-lg border border-gray-300 px-3 text-[13px] font-bold">Copy</button></div>
          <a href={`/embed/assistant/${slug}`} target="_blank" rel="noopener" className="mt-2 inline-block text-[13.5px] font-bold underline">Try your assistant ›</a>
          {list.length > 0 && (<>
            <p className="mt-5 text-[14px] font-bold">Upcoming requests</p>
            <ul className="mt-1 divide-y divide-gray-100 text-[14px]">{list.map((x, i) => <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-1.5"><span>{x.day} {x.time} · {x.name}{x.service ? ` · ${x.service}` : ""}</span>{x.status === "requested" ? <span className="flex gap-2"><a href={`/api/directory/assistant/answer?t=${x.token}&a=confirm`} target="_blank" rel="noopener" className="rounded-full bg-emerald-700 px-3 py-1 text-[12.5px] font-bold text-white">Confirm</a><a href={`/api/directory/assistant/answer?t=${x.token}&a=decline`} target="_blank" rel="noopener" className="rounded-full border border-gray-300 px-3 py-1 text-[12.5px] font-bold">Decline</a></span> : <span className={x.status === "confirmed" ? "text-emerald-700" : "text-gray-400"}>{x.status}</span>}</li>)}</ul>
          </>)}
        </>
      )}
      {msg && <p className="mt-2 text-[13.5px] font-bold text-gray-700">{msg}</p>}
    </section>
  );
}
