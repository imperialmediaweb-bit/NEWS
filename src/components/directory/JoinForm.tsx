"use client";

import HeardSelect from "@/components/HeardSelect";
import TownPicker from "@/components/directory/TownPicker";
import { townPrice, usdWhole } from "@/lib/town-packs";
import { useState } from "react";
import { DIR_CATEGORIES } from "@/lib/directory-categories";

type Fields = Record<string, string>;
type Match = { name: string; city: string; address: string | null; phone: string | null; slug: string; claimed: boolean };
const KEYS = ["name", "category", "city", "address", "zip", "phone", "website", "hours", "description", "facebook", "instagram"];

/**
 * Add or claim a business, with AI help:
 *  1. "Find my business": search the directory (to claim) and read the
 *     business's website to fill the fields.
 *  2. "Write it for me": turn a few notes into the listing text and, for
 *     Spotlight, the profile article. The owner checks everything.
 *  3. Choose Free, Spotlight ($49) or Spotlight + Homepage ($149), then pay.
 */
export default function JoinForm({ siteName, state, cities, initial, prices, st, states, pack }: { pack?: { token: string; left: number; back: string } | null; st: string; states: { st: string; name: string }[]; siteName: string; state: string; cities: string[]; initial: (Fields & { slug: string }) | null; prices: { bundle?: string; save?: string; spotlight: string; home: string } }) {
  const [f, setF] = useState<Fields>(() => Object.fromEntries(KEYS.map((k) => [k, initial?.[k] || ""])));
  const [claimSlug, setClaimSlug] = useState<string | null>(initial?.slug || null);
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [finding, setFinding] = useState(false);
  const [writing, setWriting] = useState(false);
  const [notes, setNotes] = useState("");
  const [title, setTitle] = useState("");
  const [article, setArticle] = useState("");
  const [tier, setTier] = useState<"free" | "spotlight" | "spotlight_home" | "spotlight_bundle">("spotlight");
  const [towns, setTowns] = useState<string[]>([]);
  const [townDraft, setTownDraft] = useState(false);
  const [done, setDone] = useState<{ left: number; slug: string } | null>(null); // a client added from a Spotlight pack
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; link?: { label: string; href: string } } | null>(null);
  const [reviewHref, setReviewHref] = useState<string | null>(null);
  const [joined, setJoined] = useState(false);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function find() {
    if (!f.name && !f.website) { setMsg({ ok: false, text: "Type the business name (and the website, if you have one)." }); return; }
    setFinding(true); setMsg(null);
    const r = await fetch("/api/directory/assist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "find", name: f.name, city: f.city, website: f.website }) }).then((x) => x.json()).catch(() => null);
    setFinding(false);
    if (!r) { setMsg({ ok: false, text: "Search is busy. Fill the fields yourself or try again." }); return; }
    setMatches(r.matches || []);
    if (r.fields) {
      setF((x) => { const n = { ...x }; for (const k of KEYS) if (r.fields[k] && !x[k]) n[k] = String(r.fields[k]); if (r.fields.category && DIR_CATEGORIES.some((c) => c.slug === r.fields.category)) n.category = n.category || r.fields.category; return n; });
      setMsg({ ok: true, text: "We filled in what we found on your website. Please check every field." });
    } else if (f.website) setMsg({ ok: false, text: "We couldn't read that website. Please fill in the fields yourself." });
  }
  async function write() {
    setWriting(true); setMsg(null);
    const r = await fetch("/api/directory/assist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "write", ...f, category: DIR_CATEGORIES.find((c) => c.slug === f.category)?.name || "", notes }) }).then(async (x) => ({ ok: x.ok, j: await x.json() })).catch(() => null);
    setWriting(false);
    if (!r?.ok) { setMsg({ ok: false, text: r?.j?.error || "The writing assistant is busy. Try again in a minute." }); return; }
    setF((x) => ({ ...x, description: r.j.description || x.description }));
    setTitle(r.j.title || ""); setArticle(r.j.article || "");
    setMsg({ ok: true, text: "Done. Read it and change anything that isn't exactly right." });
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setMsg(null);
    if (townDraft) { setMsg({ ok: false, text: "You typed another town in step 3. Press “Add”, or clear it." }); return; }
    setBusy(true);
    const data = new FormData(e.currentTarget);
    for (const k of KEYS) data.set(k, f[k] || "");
    data.set("mode", claimSlug ? "claim" : "new");
    if (claimSlug) data.set("business_slug", claimSlug);
    data.set("more_towns", towns.join("\n"));
    if (pack) data.set("pack", pack.token);
    data.set("tier", tier); data.set("article_title", title); data.set("article", article);
    // where the owner came from: the first page of this visit and its referrer, plus this page's referrer
    try {
      const first = JSON.parse(sessionStorage.getItem("dir_src") || "null") as { ref: string; page: string } | null;
      data.set("src", JSON.stringify({ ref: first?.ref || document.referrer, landing: first?.page || location.href, join_ref: document.referrer }).slice(0, 1500));
    } catch { data.set("src", JSON.stringify({ ref: document.referrer, landing: location.href })); }
    const r = await fetch("/api/directory/submit", { method: "POST", body: data }).then(async (x) => ({ ok: x.ok, j: await x.json() })).catch(() => null);
    if (r?.ok && r.j.url) { window.location.href = r.j.url; return; }
    setBusy(false);
    if (r?.ok && r.j.packLeft !== undefined) { setDone({ left: r.j.packLeft, slug: r.j.slug }); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    if (r?.ok && r.j.confirm) { setMsg({ ok: true, text: "This page is already yours. We sent you an email: open the link in it, check the details and press “Save changes”. They show on your page right away." }); return; }
    if (r?.ok && r.j.review) { setMsg({ ok: true, text: `Thank you! ${siteName} will check your listing within one business day and email you when it's live.${towns.length ? ` The same email has the link to add your other ${towns.length} for ${usdWhole(townPrice(towns.length).cents)}. You pay nothing until then.` : ""}` }); setJoined(true); if (r.j.testimonial) setReviewHref(r.j.testimonial); return; }
    setMsg({ ok: false, text: r?.j?.error || "Something went wrong. Nothing was charged.", link: r?.j?.link });
  }

  const field = "mt-1 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-3 text-[16px] transition focus:border-gray-900 focus:outline-none focus:ring-4 focus:ring-gray-900/10";
  const L = ({ k, label, hint, type = "text", list }: { k: string; label: string; hint?: string; type?: string; list?: string }) => (
    <label className="text-[14px] font-bold">{label}{hint && <span className="font-normal text-gray-500"> ({hint})</span>}<input value={f[k]} onChange={set(k)} type={type} list={list} className={field} /></label>
  );
  const plans = [
    { id: "free" as const, name: "Free listing", price: "$0", points: ["Name, category, town, phone, website", "Reader reviews", "Checked by our staff"] },
    { id: "spotlight" as const, name: "Business Spotlight", price: prices.spotlight, points: ["Top of your town's list for 12 months", "Profile article about your business in the paper", "Photo, website link, ★ Featured badge", "Badge for your own website"], best: true },
    { id: "spotlight_home" as const, name: "Spotlight + Homepage", price: prices.home, points: ["Everything in Spotlight", `7 days on the ${siteName} homepage`] },
    ...(prices.bundle ? [{ id: "spotlight_bundle" as const, name: "Complete package", price: prices.bundle, points: ["Spotlight + 7 days on the homepage", "Readers' Choice award plaque + badge", "A coupon with your own code (30 days)", `Save ${prices.save}`] }] : []),
  ];

  if (done && pack) return (
    <div>
      <h2 className="pf-display text-[30px] font-black leading-tight">{f.name} is first in {f.city}</h2>
      <p className="mt-2 text-[17px] text-gray-700">The article goes live on {siteName} in 24 hours. You have {done.left} {done.left === 1 ? "place" : "places"} left.</p>
      <a href={pack.back} className="mt-6 block rounded-xl bg-gray-900 px-6 py-4 text-center text-[19px] font-black text-white">{done.left ? "Add another client" : "See all my clients"}</a>
      <a href={`/directory/listing/${done.slug}`} className="mt-4 block text-center text-[17px] font-bold underline underline-offset-4">See this page</a>
    </div>
  );

  return (
    <form onSubmit={submit} className="mt-6 space-y-6">
      {pack && <p className="rounded-xl border-[3px] border-gray-900 bg-[#ffc83d] px-4 py-3 text-[17px] font-bold">Business Spotlight for your client. This uses 1 of your {pack.left} {pack.left === 1 ? "place" : "places"}, nothing to pay.</p>}
      <section>
        <h2 className="text-[20px] font-black">1. {pack ? "Find your client's business" : "Find your business"}</h2>
        <p className="mt-1 text-[14.5px] text-gray-600">Type the name and town, and your website if you have one. We&apos;ll look for your listing and fill in the details for you.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {L({ k: "name", label: "Business name" })}
          {L({ k: "city", label: "City or town", list: "join-cities" })}
          {L({ k: "website", label: "Website", hint: "optional" })}
        </div>
        <datalist id="join-cities">{cities.map((c) => <option key={c} value={c} />)}</datalist>
        <button type="button" onClick={find} disabled={finding} className="mt-4 rounded-full bg-gray-900 px-6 py-3 text-[15px] font-black text-white disabled:opacity-60">{finding ? "Searching…" : "🔎 Find my business"}</button>
        {matches && matches.length > 0 && !claimSlug && (
          <div className="mt-4 border-t pt-3">
            <p className="text-[14px] font-bold">Is one of these yours?</p>
            <ul className="mt-2 space-y-2">
              {matches.map((m) => (
                <li key={m.slug} className="flex flex-wrap items-center justify-between gap-2 bg-gray-50 p-3 text-[14.5px]">
                  <span><b>{m.name}</b> · {m.city}{m.address ? ` · ${m.address}` : ""}{m.phone ? ` · ${m.phone}` : ""}</span>
                  <button type="button" onClick={() => { setClaimSlug(m.slug); setF((x) => ({ ...x, name: m.name, city: m.city, address: x.address || m.address || "", phone: x.phone || m.phone || "" })); }} className="rounded-full border border-gray-900 px-3 py-1 text-[13px] font-bold">This is mine</button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {claimSlug && <p className="mt-3 bg-blue-50 p-3 text-[14px] font-semibold text-blue-900">You&apos;re claiming an existing listing. <button type="button" className="underline" onClick={() => setClaimSlug(null)}>Not mine, add a new one</button></p>}
      </section>

      <section className="mt-8 border-t border-gray-200 pt-8">
        <h2 className="text-[20px] font-black">2. {pack ? "Business details" : "Your details"}</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <label className="text-[14px] font-bold">Category<select value={f.category} onChange={set("category")} required className={field}><option value="">Choose…</option>{DIR_CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.group} · {c.name}</option>)}</select></label>
          {L({ k: "phone", label: "Phone", type: "tel" })}
          {L({ k: "address", label: "Street address", hint: "optional" })}
          {L({ k: "zip", label: "ZIP code", hint: "optional" })}
          {L({ k: "hours", label: "Opening hours", hint: "e.g. Mon-Fri 8am-5pm" })}
          {L({ k: "facebook", label: "Facebook page", hint: "optional" })}
          {L({ k: "instagram", label: "Instagram", hint: "optional" })}
        </div>
        <div className="mt-5 border-t pt-4">
          <label className="block text-[14px] font-bold">Tell us about the business in your own words <span className="font-normal text-gray-500">(services, how long you&apos;ve been open, what customers like, area you serve)</span>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} maxLength={2000} className={field} placeholder="Family-owned plumbing company since 2009, 24/7 emergency service, water heaters and drain cleaning, serving Billings and Laurel." />
          </label>
          <button type="button" onClick={write} disabled={writing} className="mt-3 px-5 py-2.5 text-[15px] font-black text-white disabled:opacity-60" style={{ background: "linear-gradient(90deg,#7c3aed,#db2777)" }}>{writing ? "Writing…" : "✨ Write it for me"}</button>
          <span className="ml-3 text-[13px] text-gray-500">Uses only what you wrote and your website. You can edit everything.</span>
        </div>
        <label className="mt-4 block text-[14px] font-bold">Listing description<textarea value={f.description} onChange={set("description")} rows={3} maxLength={900} className={field} /></label>
      </section>

      {!pack && <section className="mt-8 border-t border-gray-200 pt-8">
        <h2 className="text-[20px] font-black">3. Do you have other locations or serve other towns?</h2>
        <p className="mt-1 text-[16px] text-gray-700">One page is free. Every other location or town is a paid page. Add them now and pay only after your free page is live.</p>
        <details className="mt-3">
          <summary className="w-fit cursor-pointer rounded-xl border-[3px] border-gray-900 px-5 py-3 text-[17px] font-black">Yes, add them{towns.length ? ` (${towns.length})` : ""}</summary>
          <div className="mt-5"><TownPicker value={towns} onChange={setTowns} st={st} states={states} ink="#1d2430" own={f.city} onDraft={setTownDraft} /></div>
        </details>
      </section>}

      <section className="mt-8 border-t border-gray-200 pt-8">
        <h2 className="text-[20px] font-black">{pack ? "3. The article" : "4. Choose your plan"}</h2>
        {!pack && <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {plans.map((p) => (
            <button type="button" key={p.id} onClick={() => setTier(p.id)} aria-pressed={tier === p.id} className={`relative border-2 p-4 text-left transition ${tier === p.id ? "border-gray-900 bg-gray-50 shadow-md" : "border-gray-200 hover:border-gray-400"}`}>
              {p.best && <span className="absolute -top-3 left-3 bg-amber-400 px-2 py-0.5 text-[11px] font-black uppercase">Most popular</span>}
              <b className="block text-[16px]">{p.name}</b>
              <span className="mt-1 block text-[28px] font-black">{p.price}<span className="text-[13px] font-bold text-gray-500">{p.id === "free" ? "" : " once"}</span></span>
              <ul className="mt-2 space-y-1 text-[13.5px] text-gray-700">{p.points.map((x) => <li key={x}>✓ {x}</li>)}</ul>
            </button>
          ))}
        </div>}
        {tier !== "free" && (
          <div className="mt-5 border-t pt-4">
            <p className="text-[14px] font-bold">Your Spotlight article <span className="font-normal text-gray-500">(published on {siteName}, labelled as sponsored. Use “Write it for me” above or write your own.)</span></p>
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={140} placeholder="Headline" className={field} />
            <textarea value={article} onChange={(e) => setArticle(e.target.value)} rows={8} maxLength={6000} placeholder="A few paragraphs about your business." className={field} />
          </div>
        )}
      </section>

      <section className="mt-8 border-t border-gray-200 pt-8">
        <h2 className="text-[20px] font-black">{pack ? "4. Your contact" : "5. About you"}</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <label className="text-[14px] font-bold">Your name<input name="owner_name" required maxLength={120} className={field} /></label>
          <label className="text-[14px] font-bold">Your email<input name="owner_email" type="email" required maxLength={200} className={field} /></label>
          {!pack && <HeardSelect className={field} />}
          <label className="text-[14px] font-bold">Logo or photo <span className="font-normal text-gray-500">(optional)</span><input name="photo" type="file" accept="image/jpeg,image/png,image/webp" className="mt-1 block w-full text-[14px]" /></label>
        </div>
        <input name="company_url" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
        <label className="mt-4 flex items-start gap-2 text-[14px]">
          <input type="checkbox" name="consent" required className="mt-1" />
          <span>{pack ? "The owner agreed to this" : "I own or manage this business"}, the details are true, and I understand {tier === "free" ? "the listing is checked before it goes live" : pack ? "this uses one place from my pack, the article is labelled as sponsored" : `Spotlight is a one-time payment of ${tier === "spotlight" ? prices.spotlight : tier === "spotlight_bundle" ? prices.bundle : prices.home}, the article is labelled as sponsored and goes live within 24 hours unless ${siteName} declines it (full refund)`}. I agree to the <a href="/directory/terms" target="_blank" className="underline">directory terms</a>.</span>
        </label>
        {msg && <p className={`mt-4 p-3 text-[14.5px] font-semibold ${msg.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>{msg.text}{msg.link && <a href={msg.link.href} className="mt-3 block w-fit rounded-xl bg-gray-900 px-5 py-3 text-[16px] font-black text-white">{msg.link.label}</a>}</p>}
        {joined && (
          <div className="mt-4 rounded-2xl border-2 border-gray-900 bg-white p-5">
            <p className="text-[20px] font-black">Watch your email: two things are waiting for you</p>
            <p className="mt-3 text-[16px]"><b>1. Your certificate, free.</b> <span className="text-gray-700">Print it and hang it on your wall.</span></p>
            {/* the price rule: welcomeEligible in lib/owner-agent.ts */}
            <p className="mt-2 text-[16px]"><b>2. A news article about your business: $29, one-time payment, no subscription.</b> <span className="text-gray-700">Our assistant writes it and you read it free in your account. Change anything you want. If you like it, publish it on {siteName}: your first article is $29 in the first 7 days after approval, then $49, also paid once.</span></p>
            <p className="mt-3 text-[15px] text-gray-700">Both links come in the email we send when your listing is approved.</p>
          </div>
        )}
        {joined && reviewHref && (
          <a href={reviewHref} className="mt-4 block rounded-2xl border-2 border-gray-900 bg-amber-50 p-4 text-[15px] hover:bg-amber-100">
            <b className="block text-[17px]">★ How was listing with us?</b>
            <span className="text-gray-700">Two sentences about your experience help other {state} owners. Optional, takes a minute ›</span>
          </a>
        )}
        {joined && (
          <div className="mt-4 rounded-2xl border-2 border-gray-900 bg-white p-4 text-[14.5px]">
            <p className="text-[17px] font-bold">Next: your own website, already built for you</p>
            <p className="mt-1 text-gray-700">When your listing is approved we build a free preview of your business website and email you the link. No card needed to see it.</p>
            <ul className="mt-2 list-disc pl-5 text-gray-700">
              <li>Your services, photos, logo, hours and a booking or call button</li>
              <li>An AI assistant that changes it for you: just tell it what you want</li>
              <li>Messages from customers straight to your inbox</li>
            </ul>
            <p className="mt-2 font-semibold">Publish it only if you like it: $9 the first month, then $29/month, or $249/year. Premium puts you first in your city list.</p>
          </div>
        )}
        <button disabled={busy} className="mt-4 w-full rounded-full bg-gray-900 px-6 py-4 shadow-lg transition hover:-translate-y-0.5 text-[17px] font-black uppercase tracking-wider text-white disabled:opacity-60">
          {busy ? "One moment…" : pack ? "Add this client" : tier === "free" ? `Submit free listing` : `Continue to secure payment · ${tier === "spotlight" ? prices.spotlight : tier === "spotlight_bundle" ? prices.bundle : prices.home}`}
        </button>
        <p className="mt-2 text-center text-[13px] text-gray-500">{pack ? "" : "Card payment by Stripe. "}We don&apos;t list adult services, cannabis or vape shops, weapons or gambling. {state} businesses only.</p>
      </section>
    </form>
  );
}
