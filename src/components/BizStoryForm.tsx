"use client";
import HeardSelect from "@/components/HeardSelect";
import { useState } from "react";
import VoiceAnswers from "@/components/VoiceAnswers";

/**
 * Order form for the two owner stories: "Meet the Owner" (an interview in the owner's own
 * words) and "Grand Opening" (an opening announcement). The answers become the article;
 * nothing is rewritten or added. Payment through the shared paid checkout.
 */
type Mode = "owner_interview" | "grand_opening";
const QUESTIONS: Record<Mode, Array<{ k: string; q: string; hint: string; long?: boolean; optional?: boolean }>> = {
  owner_interview: [
    { k: "start", q: "How did you start the business?", hint: "When and why you opened, how it began.", long: true },
    { k: "what", q: "What do you do, and who are your customers?", hint: "Your services or products, the people you serve.", long: true },
    { k: "different", q: "What makes you different?", hint: "What customers tell you they like about you.", long: true },
    { k: "town", q: "What do you love about your town?", hint: "Your community, a local tradition, your neighbours.", long: true },
    { k: "proud", q: "What are you most proud of?", hint: "A moment, a customer story, a milestone.", long: true, optional: true },
    { k: "next", q: "What's next, and what would you tell readers?", hint: "Plans, an invitation, how to reach you.", long: true },
  ],
  grand_opening: [
    { k: "date", q: "Opening date", hint: "For example: Saturday, Jan. 10, 2027" },
    { k: "address", q: "Address", hint: "Where customers find you" },
    { k: "what", q: "What will you offer?", hint: "Your products or services, in a few sentences.", long: true },
    { k: "event", q: "Opening event or offer", hint: "Ribbon cutting, discount, free samples… leave empty if none.", long: true, optional: true },
    { k: "hours", q: "Opening hours", hint: "For example: Mon–Sat 9 AM–6 PM" },
    { k: "who", q: "Who is behind it?", hint: "The owner(s) and a line about them.", long: true, optional: true },
  ],
};

export default function BizStoryForm({ mode, price, acc, siteName, prefill, reward }: { mode: Mode; price: number; acc: string; siteName: string; prefill?: { business?: string; city?: string; website?: string }; reward?: { t: string; b: number } }) {
  const [a, setA] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const input = "mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-[15px] font-normal";
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr("");
    const f = new FormData(e.currentTarget);
    const biz = String(f.get("business") || "").trim(), city = String(f.get("city") || "").trim(), owner = String(f.get("owner") || "").trim();
    const qs = QUESTIONS[mode];
    const body = mode === "owner_interview"
      ? [`${owner} runs ${biz} in ${city}. In this interview, ${owner.split(" ")[0]} answers in their own words.`,
         ...qs.filter((q) => (a[q.k] || "").trim()).map((q) => `**${q.q}**\n\n${a[q.k].trim()}`)].join("\n\n")
      : [`${biz} opens in ${city} on ${a.date || ""}.`, a.address ? `**Where:** ${a.address}` : "", a.what || "", a.event ? `**Opening event:** ${a.event}` : "", a.hours ? `**Hours:** ${a.hours}` : "", a.who || ""].filter(Boolean).join("\n\n");
    f.set("product", mode);
    if (reward) { f.set("reward_t", reward.t); f.set("reward_b", String(reward.b)); }
    f.set("title", mode === "owner_interview" ? `Meet the owner: ${owner} of ${biz} in ${city}` : `${biz} opens in ${city} on ${a.date || "opening day"}`);
    f.set("body", body);
    setBusy(true);
    // where the buyer came from (first page of this visit and its referrer), as on the other order forms
    try {
      const first = JSON.parse(sessionStorage.getItem("dir_src") || "null") as { ref: string; page: string } | null;
      f.set("src", JSON.stringify({ ref: first?.ref || document.referrer, landing: first?.page || location.href }).slice(0, 1500));
    } catch { /* no storage */ }
    const r = await fetch("/api/paid/checkout", { method: "POST", body: f });
    const j = await r.json().catch(() => ({}));
    if (j.url) { window.location.href = j.url; return; }
    setErr(j.error || "Something went wrong. Try again."); setBusy(false);
  }
  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-[14px] font-bold">Business name<input name="business" required maxLength={160} defaultValue={prefill?.business} className={input} /></label>
        <label className="block text-[14px] font-bold">Town or city<input name="city" required maxLength={80} defaultValue={prefill?.city} className={input} /></label>
        {mode === "owner_interview" && <label className="block text-[14px] font-bold">Owner&apos;s name<input name="owner" required maxLength={80} className={input} /></label>}
        <label className="block text-[14px] font-bold">Website <span className="font-normal text-gray-500">(optional)</span><input name="website" type="url" placeholder="https://" defaultValue={prefill?.website} className={input} /></label>
      </div>
      <VoiceAnswers acc={acc} questions={QUESTIONS[mode].filter((q) => q.long || mode === "owner_interview").map(({ k, q }) => ({ k, q }))} onAnswers={(x) => setA((cur) => { const n = { ...cur }; for (const [k, v] of Object.entries(x)) if (v) n[k] = v; return n; })} />
      {QUESTIONS[mode].map((q) => (
        <label key={q.k} className="block text-[14.5px] font-bold">{q.q}{q.optional && <span className="font-normal text-gray-500"> (optional)</span>}
          {q.long
            ? <textarea required={!q.optional} rows={3} maxLength={900} placeholder={q.hint} value={a[q.k] || ""} onChange={(e) => setA({ ...a, [q.k]: e.target.value })} className={input} />
            : <input required={!q.optional} maxLength={160} placeholder={q.hint} value={a[q.k] || ""} onChange={(e) => setA({ ...a, [q.k]: e.target.value })} className={input} />}
        </label>
      ))}
      <label className="block text-[14px] font-bold">{mode === "owner_interview" ? "Your photo" : "A photo of the business"} <span className="font-normal text-gray-500">(JPG or PNG, recommended)</span><input name="photo" type="file" accept="image/jpeg,image/png,image/webp" className="mt-1 block text-[14px]" /></label>
      <label className="block text-[14px] font-bold">More photos <span className="font-normal text-gray-500">(optional, up to 2, shown inside the story)</span><input name="photo_extra" type="file" multiple accept="image/jpeg,image/png,image/webp" className="mt-1 block text-[14px]" /></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-[14px] font-bold">Your name<input name="name" required maxLength={120} className={input} /></label>
        <label className="block text-[14px] font-bold">Email <span className="font-normal text-gray-500">(receipt and link)</span><input name="email" type="email" required className={input} /></label>
        <HeardSelect className={input} />
      </div>
      <input name="company_url" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <label className="flex items-start gap-2 text-[13.5px] text-gray-700"><input type="checkbox" name="consent" required className="mt-1" /> The answers are true and mine to publish. {siteName} publishes them as written, labelled as sponsored, after a short editorial check.</label>
      {err && <p className="text-[14px] font-semibold text-red-700">{err}</p>}
      <button disabled={busy} className="w-full rounded-lg py-3 text-[17px] font-black text-white disabled:opacity-50" style={{ background: acc }}>{busy ? (reward ? "Sending…" : "Opening payment…") : reward ? "Send my free article" : `Continue to payment: $${price}`}</button>
    </form>
  );
}
