"use client";

import { useEffect, useRef, useState } from "react";

type Svc = { name: string; minutes: number; price?: string };
type Day = { day: string; label: string; times: number[] };
const hhmm = (m: number) => `${((Math.floor(m / 60) + 11) % 12) + 1}:${String(m % 60).padStart(2, "0")} ${m < 720 ? "AM" : "PM"}`;

/** The AI Assistant chat: answers customers and books appointment requests inside the opening hours. */
export default function AssistantChat({ slug, acc, ink, siteName, startBooking, ...init }: {
  slug: string; acc: string; ink: string; siteName: string; startBooking?: boolean; name: string; greeting: string; services: Svc[]; bookable: boolean;
}) {
  // the page itself can sit in an edge cache: name, greeting, services and booking come fresh from the API
  const [cfg, setCfg] = useState<{ name: string; greeting: string; services: Svc[]; bookable: boolean; off?: boolean }>(init);
  const { name, greeting, services, bookable } = cfg;
  const [log, setLog] = useState<Array<{ q: string; a: string }>>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"chat" | "svc" | "time" | "form" | "done">(startBooking && bookable ? (services.length ? "svc" : "time") : "chat");
  const [svc, setSvc] = useState<Svc | null>(null);
  const [days, setDays] = useState<Day[] | null>(null);
  const [pick, setPick] = useState<{ day: string; label: string; minute: number } | null>(null);
  const [f, setF] = useState({ name: "", email: "", phone: "", note: "" });
  const [err, setErr] = useState("");
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [log, mode, busy]);
  const post = (body: object) => fetch("/api/directory/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, ...body }) }).then((r) => r.json()).catch(() => null);

  useEffect(() => {
    post({ action: "config" }).then((r) => {
      if (r?.name) { setCfg({ name: r.name, greeting: r.greeting, services: r.services || [], bookable: !!r.bookable }); if (startBooking && r.bookable) setMode(r.services?.length ? "svc" : "time"); }
      else if (r?.error) setCfg((c) => ({ ...c, off: true }));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (mode !== "time") return;
    setDays(null);
    post({ action: "slots", service: svc?.name }).then((r) => setDays(r?.slots || []));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, svc]);

  async function ask(text: string) {
    const t = text.trim(); if (!t || busy) return;
    setBusy(true); setQ("");
    const r = await post({ action: "chat", q: t, history: log });
    setLog((l) => [...l, { q: t, a: r?.answer || r?.error || "Sorry, something went wrong. Please try again." }]);
    setBusy(false);
    if (r?.book) setMode(services.length ? "svc" : "time");
  }
  async function book() {
    if (!pick) return;
    setBusy(true); setErr("");
    const r = await post({ action: "book", ...f, day: pick.day, minute: pick.minute, service: svc?.name });
    setBusy(false);
    if (r?.ok) setMode("done"); else { setErr(r?.error || "Could not send. Please try again."); if (/taken/.test(r?.error || "")) setMode("time"); }
  }
  const btn = "rounded-full px-4 py-2 text-[14px] font-bold text-white disabled:opacity-50";
  const input = "w-full rounded-lg border border-gray-300 px-3 py-2 text-[15px]";
  if (cfg.off) return <div className="grid h-full min-h-[300px] place-items-center bg-white p-6 text-center font-sans text-[15px] text-gray-600">This assistant isn&apos;t available right now. Please call {name} directly.</div>;
  return (
    <div className="flex h-full min-h-[420px] flex-col bg-white font-sans text-gray-900">
      <div className="flex items-center gap-3 px-4 py-3 text-white" style={{ background: ink }}>
        <span className="grid h-9 w-9 place-items-center rounded-full text-[18px]" style={{ background: acc }}>✨</span>
        <div className="min-w-0"><p className="truncate text-[15px] font-black">{name}</p><p className="text-[12px] opacity-80">AI assistant · answers 24/7</p></div>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        <p className="w-fit max-w-[88%] rounded-2xl rounded-bl-sm bg-gray-100 px-3.5 py-2 text-[14.5px]">{greeting}</p>
        {log.map((x, i) => (
          <div key={i} className="space-y-2">
            <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm px-3.5 py-2 text-[14.5px] text-white" style={{ background: acc }}>{x.q}</p>
            <p className="w-fit max-w-[88%] rounded-2xl rounded-bl-sm bg-gray-100 px-3.5 py-2 text-[14.5px]">{x.a}</p>
          </div>
        ))}
        {busy && mode === "chat" && <p className="text-gray-400">● ● ●</p>}
        {mode === "svc" && (
          <div className="rounded-xl border border-gray-200 p-3">
            <p className="text-[14px] font-bold">What would you like to book?</p>
            <div className="mt-2 grid gap-2">{services.map((s) => <button key={s.name} onClick={() => { setSvc(s); setMode("time"); }} className="flex justify-between rounded-lg border border-gray-300 px-3 py-2 text-left text-[14px] hover:border-gray-900"><span className="font-bold">{s.name}</span><span className="text-gray-600">{s.minutes} min{s.price ? ` · ${s.price}` : ""}</span></button>)}</div>
          </div>
        )}
        {mode === "time" && (
          <div className="rounded-xl border border-gray-200 p-3">
            <p className="text-[14px] font-bold">Pick a day and time{svc ? ` for ${svc.name}` : ""}</p>
            {!days ? <p className="mt-2 text-[14px] text-gray-500">Loading times…</p> : !days.length ? <p className="mt-2 text-[14px] text-gray-600">No online times in the next two weeks. Please call.</p> : (
              <div className="mt-2 max-h-[260px] space-y-2 overflow-y-auto">{days.map((d) => (
                <div key={d.day}><p className="text-[12.5px] font-bold text-gray-500">{d.label}</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">{d.times.map((m) => <button key={m} onClick={() => { setPick({ day: d.day, label: d.label, minute: m }); setMode("form"); }} className="rounded-md border border-gray-300 px-2.5 py-1 text-[13px] font-semibold hover:border-gray-900">{hhmm(m)}</button>)}</div></div>
              ))}</div>
            )}
          </div>
        )}
        {mode === "form" && pick && (
          <form onSubmit={(e) => { e.preventDefault(); book(); }} className="space-y-2 rounded-xl border border-gray-200 p-3">
            <p className="text-[14px] font-bold">{svc ? `${svc.name} · ` : ""}{pick.label}, {hhmm(pick.minute)} <button type="button" onClick={() => setMode("time")} className="ml-1 text-[12.5px] font-normal underline">change</button></p>
            <input required placeholder="Your name" maxLength={100} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={input} />
            <input required type="email" placeholder="Email (for the confirmation)" maxLength={200} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className={input} />
            <input type="tel" placeholder="Phone (optional)" maxLength={40} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} className={input} />
            <textarea placeholder="Anything they should know? (optional)" maxLength={500} rows={2} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} className={input} />
            {err && <p className="text-[13px] text-red-700">{err}</p>}
            <button disabled={busy} className={`${btn} w-full`} style={{ background: acc }}>{busy ? "Sending…" : "Request this time"}</button>
            <p className="text-[11.5px] text-gray-500">{name} confirms by email. Free, no payment here.</p>
          </form>
        )}
        {mode === "done" && <p className="rounded-xl bg-emerald-50 p-3 text-[14.5px] font-bold text-emerald-800">✓ Request sent! You&apos;ll get an email as soon as {name} confirms.</p>}
        <div ref={end} />
      </div>
      <div className="border-t border-gray-100 p-3">
        {mode === "chat" && log.length === 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {bookable && <button onClick={() => setMode(services.length ? "svc" : "time")} className="rounded-full px-3 py-1.5 text-[13px] font-bold text-white" style={{ background: acc }}>📅 Book an appointment</button>}
            {["What are your hours?", "Where are you located?", "What do you offer?"].map((c) => <button key={c} onClick={() => ask(c)} className="rounded-full border border-gray-300 px-3 py-1.5 text-[13px] font-semibold">{c}</button>)}
          </div>
        )}
        {mode !== "chat" && mode !== "done" && <button onClick={() => setMode("chat")} className="mb-2 text-[13px] underline">‹ Back to chat</button>}
        {mode === "chat" && log.length > 0 && bookable && <button onClick={() => setMode(services.length ? "svc" : "time")} className="mb-2 rounded-full px-3 py-1.5 text-[13px] font-bold text-white" style={{ background: acc }}>📅 Book an appointment</button>}
        <form onSubmit={(e) => { e.preventDefault(); if (mode !== "chat") setMode("chat"); ask(q); }} className="flex gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={400} placeholder="Type your question…" aria-label="Your question" className="min-w-0 flex-1 rounded-full border border-gray-300 px-4 py-2 text-[15px]" />
          <button disabled={busy || q.trim().length < 2} className={btn} style={{ background: acc }}>Send</button>
        </form>
        <p className="mt-2 text-center text-[11px] text-gray-400">Powered by {siteName} · answers come from the business&apos;s listing</p>
      </div>
    </div>
  );
}
