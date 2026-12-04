"use client";
import { useEffect, useRef, useState } from "react";

/** The owner's AI assistant: a prepared article to publish, ideas, and a chat. */
type Draft = { title: string; body: string; ideas: string[] } | null;
type Msg = { q: string; a: string; action?: string | null };

export default function OwnerAgent(p: { token: string; businessId: number; businessName: string; businessSlug: string; email: string; website?: string | null; siteName: string; acc: string }) {
  const [draft, setDraft] = useState<Draft>(null);
  const [state, setState] = useState<"loading" | "ready" | "none">("loading");
  const [welcome, setWelcome] = useState(false);
  const [title, setTitle] = useState(""), [body, setBody] = useState("");
  const [agree, setAgree] = useState(false), [paying, setPaying] = useState(false), [err, setErr] = useState("");
  const [chat, setChat] = useState<Msg[]>([]), [q, setQ] = useState(""), [asking, setAsking] = useState(false);
  const draftRef = useRef<HTMLDivElement>(null);

  const [notes, setNotes] = useState("");
  const [needInfo, setNeedInfo] = useState(false), [showInfo, setShowInfo] = useState(false);
  const [info, setInfo] = useState({ services: "", team: "", different: "", since: "" });
  const saveInfo = async () => {
    const facts = [info.services && `Services: ${info.services}`, info.team && `Team: ${info.team}`, info.different && `What makes us different: ${info.different}`, info.since && `In business since / where: ${info.since}`].filter(Boolean).join(". ");
    if (facts.length < 10) return;
    await fetch("/api/directory/agent", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t: p.token, b: p.businessId, mode: "remember", facts }) }).catch(() => null);
    setNeedInfo(false); setShowInfo(false); load(true);
  };
  const load = async (fresh = false, withNotes = "") => {
    setState("loading");
    const r = await fetch("/api/directory/agent", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t: p.token, b: p.businessId, mode: "draft", fresh, notes: withNotes }) }).then((x) => x.json()).catch(() => null);
    setWelcome(!!r?.welcome); setNeedInfo(!r?.siteRead && !r?.known);
    if (r?.draft) { setDraft(r.draft); setTitle(r.draft.title); setBody(r.draft.body); setState("ready"); if (r.draft.limited) setErr("That's all the free new versions for today; you can still edit this one. With Business Spotlight ($49 a year) or any article you publish, you get many more."); } else setState("none");
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const publish = async () => {
    setErr("");
    if (!agree) { setErr("Please tick the box to confirm the facts are true."); return; }
    setPaying(true);
    const f = new FormData();
    Object.entries({ product: "press_release", title, body, name: p.businessName, email: p.email, business: p.businessName, website: p.website || "", consent: "on", owner_t: p.token, owner_b: String(p.businessId), src: JSON.stringify({ via: "owner-assistant" }) }).forEach(([k, v]) => f.append(k, v));
    const r = await fetch("/api/paid/checkout", { method: "POST", body: f }).then((x) => x.json()).catch(() => null);
    if (r?.url) { window.location.href = r.url; return; }
    setErr(r?.error || "Something went wrong. Please try again."); setPaying(false);
  };

  const ask = async (text?: string) => {
    const question = (text ?? q).trim();
    if (!question || asking) return;
    setAsking(true); setQ("");
    const r = await fetch("/api/directory/agent", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t: p.token, b: p.businessId, q: question, history: chat.map(({ q, a }) => ({ q, a })) }) }).then((x) => x.json()).catch(() => null);
    setChat((c) => [...c, { q: question, a: r?.answer || r?.error || "Sorry, please try again.", action: r?.action }]);
    setAsking(false);
  };

  const go: Record<string, [string, string]> = {
    draft: ["See the prepared article ›", "#agent-draft"], spotlight: ["Business Spotlight, $49 ›", `/directory/join?b=${p.businessSlug}`],
    pack: ["Press release packs ›", "/press-release#packs"], photos: ["Add photos ›", "#site"], hours: ["Add your hours ›", "#site"], website: ["Your website ›", "#site"],
  };
  const price = welcome ? "$29" : "$49";

  return (
    <div className="mt-5 bg-white p-5 shadow-sm ring-2" style={{ ["--tw-ring-color" as string]: p.acc } as React.CSSProperties}>
      <p className="text-[12px] font-bold uppercase tracking-wider text-gray-500">Your assistant · AI</p>
      <p className="mt-2 text-[16.5px] leading-relaxed">
        Hi! I&apos;m your {p.siteName} assistant for <b>{p.businessName}</b>.{" "}
        {state === "loading" ? "I'm reading your website and preparing a news article about your business. This takes about 20 seconds…"
          : state === "ready" ? <>I read your website and <b>prepared a news article about your business</b>. It&apos;s ready below: change anything and publish it for <b>{price}</b>{welcome ? " (welcome price, first 7 days)" : ""}. Ask me anything about getting more from your listing.</>
          : "Ask me anything about your listing, your place in town or getting into the news."}
      </p>

      {(needInfo || showInfo) && state !== "loading" && (
        <div className="mt-4 border-2 border-dashed border-gray-400 p-4">
          <p className="text-[15px] font-bold">{needInfo ? "I couldn't read your website. Tell me about your business and I'll write a much better article:" : "Tell me more about your business:"}</p>
          {([["services", "What services do you offer?"], ["team", "Who is on the team?"], ["different", "What makes you different?"], ["since", "Since when, and where do you work?"]] as const).map(([k, label]) => (
            <label key={k} className="mt-2 block text-[14px] font-semibold">{label}
              <input value={info[k]} onChange={(e) => setInfo({ ...info, [k]: e.target.value })} maxLength={300} className="mt-1 block w-full border border-gray-400 px-3 py-2 text-[14.5px] font-normal" />
            </label>
          ))}
          <button onClick={saveInfo} className="mt-3 px-4 py-2 text-[14px] font-black text-white" style={{ background: "#111" }}>Save and rewrite my article ›</button>
          <p className="mt-1 text-[12.5px] text-gray-500">I&apos;ll remember this for every article and answer.</p>
        </div>
      )}
      {state === "ready" && draft && (
        <div id="agent-draft" ref={draftRef} className="mt-4 scroll-mt-24 border-2 border-gray-900 p-4">
          <p className="text-[13px] font-bold uppercase tracking-wider text-gray-500">Your article, ready to publish</p>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} className="mt-2 block w-full border border-gray-400 px-3 py-2 text-[17px] font-bold" />
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={12} maxLength={6000} className="mt-2 block w-full border border-gray-400 px-3 py-2 text-[15px] leading-relaxed" />
          <label className="mt-2 flex items-start gap-2 text-[14px]"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1" /> The facts are true and I may publish them. It will be labelled “Press release”.</label>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button onClick={publish} disabled={paying} className="px-5 py-3 text-[16px] font-black text-white disabled:opacity-60" style={{ background: p.acc }}>{paying ? "Opening payment…" : `Publish it for ${price} ›`}</button>
            <button onClick={() => load(true)} className="text-[14px] font-semibold underline">Write a different one</button>
            {!needInfo && <button onClick={() => setShowInfo(!showInfo)} className="text-[14px] font-semibold underline">Tell me more about your business</button>}
          </div>
          {err && <p className="mt-2 text-[14px] text-red-700">{err}</p>}
          <div className="mt-4 bg-gray-50 p-3">
            <p className="text-[14.5px] font-semibold">What&apos;s new at {p.businessName}? Tell me in a few words and I&apos;ll rewrite the article around it.</p>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={1200} placeholder="A new service, a new team member, an anniversary, a tip for local customers…" className="mt-2 block w-full border border-gray-400 px-3 py-2 text-[14.5px]" />
            <button onClick={() => notes.trim().length > 5 && load(true, notes.trim())} className="mt-2 px-4 py-2 text-[14px] font-black text-white" style={{ background: "#111" }}>Rewrite with this ›</button>
          </div>
          <p className="mt-2 text-[12.5px] text-gray-600">Live on {p.siteName} within one business day, permanent, with a link to your website. Checked before it goes live.</p>
          {draft.ideas.length > 0 && (
            <div className="mt-4">
              <p className="text-[13px] font-bold uppercase tracking-wider text-gray-500">More ideas for later</p>
              <ul className="mt-1 space-y-1 text-[15px]">{draft.ideas.map((i) => <li key={i}>💡 {i}</li>)}</ul>
            </div>
          )}
        </div>
      )}

      <div className="mt-4 space-y-3">
        {chat.map((m, i) => (
          <div key={i} className="text-[15px]">
            <p className="font-semibold">You: {m.q}</p>
            <p className="mt-1 whitespace-pre-line rounded bg-gray-50 p-3">{m.a}</p>
            {m.action && go[m.action] && <a href={go[m.action][1]} className="mt-1 inline-block font-bold underline" style={{ color: p.acc }}>{go[m.action][0]}</a>}
          </div>
        ))}
      </div>
      {chat.length === 0 && (
        <div className="mt-3 flex flex-wrap gap-2 text-[13.5px]">
          {["How can I get more customers from this page?", "How do I move up in my town?", "What should my next article be about?"].map((s) => (
            <button key={s} onClick={() => ask(s)} className="rounded-full border border-gray-400 px-3 py-1.5 hover:bg-gray-50">{s}</button>
          ))}
        </div>
      )}
      <form onSubmit={(e) => { e.preventDefault(); ask(); }} className="mt-3 flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={600} placeholder="Ask your assistant…" className="min-w-0 flex-1 border border-gray-400 px-3 py-2 text-[15px]" />
        <button disabled={asking} className="px-4 py-2 text-[15px] font-black text-white disabled:opacity-60" style={{ background: "#111" }}>{asking ? "…" : "Ask"}</button>
      </form>
      <p className="mt-2 text-[12px] text-gray-500">AI assistant: it uses your listing, your website and our prices only, and never promises customers or rankings.</p>
    </div>
  );
}
