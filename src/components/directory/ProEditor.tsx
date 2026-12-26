"use client";
import { useState } from "react";
import { usdYear, YEAR_RULE } from "@/lib/yearly";
import type { Profile } from "@/lib/verified-pro";

/** The owner's Verified Pro panel: fill in the profile (saved any time), switch it on for $9/month. */
export default function ProEditor({ token, businessId, initial, active, acc }: { token: string; businessId: number; initial: Profile | null; active: boolean; acc: string }) {
  const [p, setP] = useState<Profile>(initial || {});
  const [services, setServices] = useState(initial?.services?.length ? initial.services : [{ name: "", pct: 0 }]);
  const [team, setTeam] = useState(initial?.team?.length ? initial.team : [{ name: "", role: "" }]);
  const [owner, setOwner] = useState<NonNullable<Profile["owner"]>>(initial?.owner || { name: "" });
  const [msg, setMsg] = useState("");
  // a portrait for the owner or a team member: uploaded, cropped square, its link kept in the profile
  async function upload(file: File | undefined, done: (url: string) => void) {
    if (!file) return;
    const fd = new FormData(); fd.append("token", token); fd.append("business_id", String(businessId)); fd.append("photo", file);
    setMsg("Uploading photo…");
    const j = await fetch("/api/directory/pro-photo", { method: "POST", body: fd }).then((r) => r.json()).catch(() => ({ error: "Upload failed." }));
    if (j.url) { done(j.url); setMsg("Photo added. Save the profile to keep it."); } else setMsg(j.error || "Upload failed.");
  }
  const Pic = ({ src, onFile, size = 56 }: { src?: string; onFile: (f?: File) => void; size?: number }) => (
    <label className="relative shrink-0 cursor-pointer overflow-hidden rounded-full bg-gray-100 ring-1 ring-gray-300" style={{ width: size, height: size }} title="Add a photo">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : <span className="grid h-full w-full place-items-center text-[11px] font-bold text-gray-500">+ photo</span>}
      <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
    </label>
  );
  const [busy, setBusy] = useState(false);
  const input = "mt-1 w-full rounded border border-gray-300 px-2.5 py-1.5 text-[14px] font-normal";
  const call = (action: string, extra: Record<string, unknown> = {}) =>
    fetch("/api/directory/pro", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, business_id: businessId, action, ...extra }) }).then((r) => r.json());
  async function save() {
    setBusy(true); setMsg("");
    const j = await call("profile", { profile: { ...p, services: services.filter((s) => s.name), team: team.filter((t) => t.name), owner: owner.name ? owner : undefined } }).catch(() => ({ error: "Could not save." }));
    setBusy(false); setMsg(j.error || (active ? "Saved. It is on your page now." : "Saved. It shows on your page once Verified Pro is on."));
  }
  async function buy(term: "month" | "year") {
    setBusy(true);
    const j = await call("checkout", { term }).catch(() => ({ error: "Could not open payment." }));
    if (j.url) { window.location.href = j.url; return; }
    setBusy(false); setMsg(j.error || "Could not open payment.");
  }
  const field = (k: keyof Profile, label: string, ph: string) => (
    <label className="block text-[13px] font-bold">{label}<input value={String(p[k] ?? "")} onChange={(e) => setP({ ...p, [k]: e.target.value })} placeholder={ph} className={input} /></label>
  );
  const sum = services.reduce((a, s) => a + (Number(s.pct) || 0), 0);
  return (
    <div id="pro" className="mt-3 scroll-mt-24 bg-white p-5 shadow-sm ring-1 ring-black/5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[18px] font-black">{active ? "✓ Verified Pro is on" : "Verified Pro"}</p>
        {!active && <span className="flex flex-wrap gap-2">
          <button onClick={() => buy("year")} disabled={busy} className="rounded-full px-5 py-2 text-[15px] font-black text-white disabled:opacity-50" style={{ background: acc }}>{usdYear(900)} a year, 3 months free</button>
          <button onClick={() => buy("month")} disabled={busy} className="rounded-full border-2 border-gray-900 px-5 py-2 text-[15px] font-bold disabled:opacity-50">$9 a month</button>
        </span>}
      </div>
      {!active && <p className="mt-2 text-[14px] text-gray-600">Monthly: cancel any time. Yearly: {YEAR_RULE.charAt(0).toLowerCase() + YEAR_RULE.slice(1)}</p>}
      {!active && <p className="mt-1 text-[14px] text-gray-600">A ✓ Verified mark next to your name, and the profile below on your page: when you started, your team, your services and rates. Customers compare on these; Google and AI assistants read them. Plus: each new review arrives by email with a reply already written for you, one click to post. Cancel any time.</p>}
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {field("founded", "Year founded", "2015")}
        {field("employees", "Team size", "2-9")}
        {field("price_range", "Price range", "$$ or $100-$500")}
        {field("hourly", "Hourly rate", "$75-$120 / hour")}
        {field("min_project", "Minimum job", "$250")}
        {field("payment", "Payment accepted", "Cash, cards, financing")}
        {field("areas", "Areas served", "Charlotte, Matthews, Concord")}
        {field("languages", "Languages", "English, Spanish")}
        {field("licenses", "Licences and insurance", "NC licence #12345, insured")}
      </div>
      <p className="mt-4 text-[13px] font-bold">Badges for your page <span className="font-normal text-gray-500">(only what is true)</span></p>
      <div className="mt-1 flex flex-wrap gap-2">
        {([["locally", "Locally owned"], ["woman", "Woman-owned"], ["veteran", "Veteran-owned"], ["family", "Family-owned"], ["minority", "Minority-owned"], ["black", "Black-owned"]] as const).map(([k, label]) => {
          const on = (p.owned || []).includes(k);
          return <button key={k} type="button" onClick={() => setP({ ...p, owned: on ? (p.owned || []).filter((x) => x !== k) : [...(p.owned || []), k] })} className={`rounded-full border px-3 py-1 text-[13px] font-bold ${on ? "border-gray-900 bg-gray-900 text-white" : "border-gray-300"}`}>{on ? "✓ " : ""}{label}</button>;
        })}
      </div>
      <p className="mt-4 text-[13px] font-bold">Services and their share of your work <span className={`font-normal ${sum > 100 ? "text-red-700" : "text-gray-500"}`}>({sum}% of 100%)</span></p>
      {services.map((s, i) => (
        <div key={i} className="mt-1 flex gap-2">
          <input value={s.name} onChange={(e) => setServices(services.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} placeholder="Roof replacement" className={`${input} flex-1`} />
          <input type="number" min={0} max={100} value={s.pct || ""} onChange={(e) => setServices(services.map((x, j) => (j === i ? { ...x, pct: Number(e.target.value) } : x)))} placeholder="%" className={`${input} w-20`} />
        </div>
      ))}
      {services.length < 8 && <button onClick={() => setServices([...services, { name: "", pct: 0 }])} className="mt-1 text-[13px] font-bold underline">+ service</button>}
      <p className="mt-4 text-[13px] font-bold">Meet the Owner <span className="font-normal text-gray-500">(a photo and a few words from you: customers trust a face)</span></p>
      <div className="mt-1 flex gap-3">
        <Pic src={owner.photo} size={72} onFile={(f) => upload(f, (url) => setOwner({ ...owner, photo: url }))} />
        <div className="grid flex-1 gap-2 sm:grid-cols-2">
          <input value={owner.name} onChange={(e) => setOwner({ ...owner, name: e.target.value })} placeholder="Your name" className={input} maxLength={60} />
          <input value={owner.role || ""} onChange={(e) => setOwner({ ...owner, role: e.target.value })} placeholder="Owner & Founder" className={input} maxLength={60} />
          <textarea value={owner.quote || ""} onChange={(e) => setOwner({ ...owner, quote: e.target.value })} placeholder="Why you started, what you promise your customers…" rows={2} maxLength={240} className={`${input} sm:col-span-2`} />
        </div>
      </div>
      <p className="mt-4 text-[13px] font-bold">Our Team</p>
      {team.map((t, i) => (
        <div key={i} className="mt-2 flex items-center gap-2">
          <Pic src={t.photo} size={44} onFile={(f) => upload(f, (url) => setTeam(team.map((x, j) => (j === i ? { ...x, photo: url } : x))))} />
          <input value={t.name} onChange={(e) => setTeam(team.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} placeholder="Name" className={`${input} flex-1`} />
          <input value={t.role} onChange={(e) => setTeam(team.map((x, j) => (j === i ? { ...x, role: e.target.value } : x)))} placeholder="Lead technician…" className={`${input} flex-1`} />
          <input type="number" min={0} max={60} value={t.years || ""} onChange={(e) => setTeam(team.map((x, j) => (j === i ? { ...x, years: Number(e.target.value) || undefined } : x)))} placeholder="Years" className={`${input} w-20`} />
        </div>
      ))}
      {team.length < 8 && <button onClick={() => setTeam([...team, { name: "", role: "" }])} className="mt-1 text-[13px] font-bold underline">+ person</button>}
      <div className="mt-4 flex items-center gap-3">
        <button onClick={save} disabled={busy || sum > 100} className="rounded bg-gray-900 px-5 py-2 text-[14.5px] font-black text-white disabled:opacity-50">Save profile</button>
        {msg && <p className="text-[13.5px] font-semibold text-gray-700">{msg}</p>}
      </div>
    </div>
  );
}
