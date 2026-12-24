import DirectoryNav from "@/components/directory/DirectoryNav";
import type { Metadata } from "next";
import ProfileFx from "@/components/directory/ProfileFx";
import Ic from "@/components/directory/Ic";
import { TZ } from "@/config/timezones";
import { rcPhase, RC_YEAR } from "@/lib/readers-choice";
import { siteFromHeaders } from "@/lib/topic-page";
import { categoryCounts, topCities, listBusinesses, dirSchema, collapseChains } from "@/lib/directory";
import { DIR_CATEGORIES, DIR_GROUPS } from "@/lib/directory-categories";
import { mockupOf } from "@/config/design-cfg";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";
import { BizCard, OsmCredit } from "@/components/directory/parts";
import pool from "@/lib/db";
import { topicOfGroup } from "@/lib/directory-topics";
import { catalog, priceLabel } from "@/lib/catalog";

/** /directory: the state's business directory hub, search by service and town. */
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const site = siteFromHeaders();
  return {
    title: `${site.state} Business Directory: Local Services, Restaurants & Shops`,
    description: `Find local businesses across ${site.state}: plumbers, electricians, restaurants, dentists, auto repair, salons and more, with phone numbers, hours and reader reviews. From ${site.name}.`,
    alternates: { canonical: `https://${site.domain}/directory` },
  };
}

export default async function DirectoryHub({ searchParams }: { searchParams: { q?: string; where?: string } }) {
  const site = siteFromHeaders();
  await dirSchema();
  const [counts, cities, featured] = await Promise.all([categoryCounts(site.slug), topCities(site.slug, 36), listBusinesses(site.slug, { limit: 6 })]);
  const q = (searchParams.q || "").trim().slice(0, 80), where = (searchParams.where || "").trim().slice(0, 60);
  let results: Awaited<ReturnType<typeof listBusinesses>> = [];
  if (q) {
    const args: unknown[] = [site.slug, `%${q.toLowerCase()}%`];
    let extra = "";
    if (where) { args.push(`%${where.toLowerCase()}%`); extra = " AND lower(city) LIKE $3"; }
    const catHit = DIR_CATEGORIES.filter((c) => c.name.toLowerCase().includes(q.toLowerCase()) || c.one.toLowerCase().includes(q.toLowerCase().replace(/s$/, ""))).map((c) => c.slug);
    args.push(catHit);
    const { rows } = await pool.query(`SELECT * FROM businesses WHERE site_slug = $1 AND status = 'active' AND (lower(name) LIKE $2 OR category = ANY($${args.length}::text[]))${extra}
      ORDER BY (tier <> 'free') DESC, rating_count DESC, name LIMIT 40`, args);
    results = rows;
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const m = mockupOf(site.slug);
  const ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  const tz = TZ[site.state] || "America/New_York";
  // businesses added by their owners in the last 30 days
  const { rows: fresh } = q ? { rows: [] } : await pool.query<{ name: string; slug: string; city: string; category: string }>(
    `SELECT name, slug, city, category FROM businesses WHERE site_slug = $1 AND status = 'active' AND source = 'owner' AND created_at > now() - interval '30 days' ORDER BY created_at DESC LIMIT 8`, [site.slug]).catch(() => ({ rows: [] }));
  const chips = ["plumbers", "restaurants", "dentists", "roofers", "auto-repair", "lawyers"].map((c) => DIR_CATEGORIES.find((x) => x.slug === c)).filter(Boolean) as typeof DIR_CATEGORIES;
  const H2 = ({ children }: { children: React.ReactNode }) => <h2 className="pf-display flex items-center gap-3 text-[26px] font-black md:text-[30px]" style={{ color: ink }}><span className="h-7 w-[5px] rounded" style={{ background: acc }} />{children}</h2>;
  return (
    <>
      <ProfileFx />
      <Header site={site} />
      <DirectoryNav site={site} home />
      <section className="relative overflow-hidden text-white" style={{ background: ink }}>
        <div aria-hidden className="absolute -right-24 -top-24 h-[420px] w-[420px] rounded-full opacity-25 blur-3xl" style={{ background: acc }} />
        <div className="relative mx-auto max-w-[1150px] px-4 py-12 md:py-16">
          <p className="text-[13px] font-black uppercase tracking-[.22em] opacity-80">{site.name} · Business Guide</p>
          <h1 className="pf-display mt-3 max-w-[820px] text-[38px] font-black leading-[1.03] md:text-[64px]">Find local businesses in {site.state}</h1>
          <p className="mt-4 max-w-[720px] text-[17.5px] opacity-90">{total > 0 ? `${total.toLocaleString("en-US")} businesses in ${cities.length >= 36 ? "hundreds of" : cities.length} ${site.state} towns` : `${site.state} businesses`}: phone numbers, hours, an honest score and reviews from real readers.</p>
          <form action="/directory" className="mt-7 flex max-w-[860px] flex-col gap-2 rounded-2xl bg-white p-2 shadow-[0_24px_60px_-20px_rgba(0,0,0,.6)] sm:flex-row">
            <input name="q" defaultValue={q} placeholder="What do you need? Plumber, pizza, dentist…" className="min-w-0 flex-1 rounded-xl px-4 py-3.5 text-[16px] text-gray-900 outline-none" aria-label="What are you looking for?" />
            <input name="where" defaultValue={where} placeholder="Which town?" className="rounded-xl border-t border-gray-200 px-4 py-3.5 text-[16px] text-gray-900 outline-none sm:w-[220px] sm:border-l sm:border-t-0" aria-label="Where?" />
            <button className="pf-btn rounded-xl px-7 py-3.5 text-[16px] font-black text-white" style={{ background: acc }}>Search</button>
          </form>
          <div className="mt-5 flex flex-wrap items-center gap-2 text-[14px]">
            <span className="opacity-75">Popular:</span>
            {chips.map((c) => <a key={c.slug} href={`/directory/category/${c.slug}`} className="rounded-full bg-white/10 px-3.5 py-1.5 font-bold ring-1 ring-white/25 hover:bg-white/20">{c.name}</a>)}
          </div>
          <div className="mt-6 flex flex-wrap gap-3"><a href="/directory/join" className="inline-block rounded-full border border-white/50 px-5 py-2.5 text-[14px] font-bold hover:bg-white/10">Own a business? Add or claim it free ›</a><a href="/directory/deals" className="inline-block rounded-full border border-white/50 px-5 py-2.5 text-[14px] font-bold hover:bg-white/10">Local deals ›</a></div>
        </div>
      </section>
      <div className="bg-[#f6f5f1]">
      <main className="mx-auto max-w-[1150px] px-4 py-10">
        {q && (
          <section className="mb-12">
            <H2>{results.length} result{results.length === 1 ? "" : "s"} for “{q}”{where ? ` in ${where}` : ""}</H2>
            <div className="mt-5 grid gap-5 md:grid-cols-2">{collapseChains(results).map((b) => <BizCard key={b.id} b={b} acc={acc} showCity tz={tz} />)}</div>
          </section>
        )}
        {!q && cities.length > 0 && (
          <section className="mb-12" data-fx="reveal">
            <H2><span className="relative mr-1 flex h-3 w-3"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" /><span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-500" /></span>Open now</H2>
            <p className="mt-1 text-[15px] text-gray-600">What&apos;s open at this minute, town by town.</p>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {cities.slice(0, 6).map((c) => <a key={c.city_slug} data-spot href={`/directory/${c.city_slug}/open-now`} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5"><b className="pf-display block text-[18px]">{c.city}</b><span className="text-[13px] font-bold text-emerald-700">See what&apos;s open ›</span></a>)}
            </div>
          </section>
        )}
        {DIR_GROUPS.map((g) => {
          const cats = DIR_CATEGORIES.filter((c) => c.group === g && (counts[c.slug] || 0) > 0);
          if (!cats.length) return null;
          return (
            <section key={g} className="mb-10" data-fx="reveal">
              <div className="flex items-end justify-between gap-3"><H2>{topicOfGroup(g)?.title || g}</H2>{topicOfGroup(g) && <a href={`/directory/topic/${topicOfGroup(g)!.slug}`} className="text-[14.5px] font-bold underline" style={{ color: acc }}>All {topicOfGroup(g)!.title.toLowerCase()} ›</a>}</div>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {cats.map((c) => (
                  <a key={c.slug} data-spot href={`/directory/category/${c.slug}`} className="group flex items-center gap-3 rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-black/5">
                    <span className="text-[26px]" aria-hidden>{c.icon}</span>
                    <span><b className="block text-[14.5px] leading-tight group-hover:underline">{c.name}</b><span className="text-[12.5px] text-gray-500">{(counts[c.slug] || 0).toLocaleString("en-US")}</span></span>
                  </a>
                ))}
              </div>
            </section>
          );
        })}
        {rcPhase() !== "results" && !q && (
          <a data-spot data-fx="reveal" href="/readers-choice" className="mb-12 flex flex-col items-start gap-4 rounded-3xl p-7 text-white shadow-sm md:flex-row md:items-center" style={{ background: acc }}>
            <Ic n="trophy" size={44} />
            <span className="min-w-0 flex-1"><span className="pf-display block text-[28px] font-black leading-tight">Readers&apos; Choice {RC_YEAR}</span><span className="block text-[15.5px] opacity-95">Vote for your favourite local businesses in {site.state}. One vote per person, and votes cannot be bought.</span></span>
            <span className="shrink-0 rounded-full bg-white px-6 py-3 text-[15px] font-black" style={{ color: acc }}>{rcPhase() === "open" ? "Vote now" : "See how it works"}</span>
          </a>
        )}
        {cities.length > 0 && (
          <section className="mb-12" data-fx="reveal">
            <H2>Browse by town</H2>
            <div className="mt-4 flex flex-wrap gap-2">{cities.map((c) => <a key={c.city_slug} href={`/directory/${c.city_slug}`} className="rounded-full border border-gray-300 bg-white px-3.5 py-1.5 text-[14px] font-semibold hover:border-gray-900">{c.city} <span className="text-gray-500">{c.n.toLocaleString("en-US")}</span></a>)}</div>
          </section>
        )}
        {fresh.length > 0 && (
          <section className="mb-12" data-fx="reveal">
            <H2>New this month</H2>
            <p className="mt-1 text-[15px] text-gray-600">Businesses added by their owners in the last 30 days.</p>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {fresh.map((f) => <li key={f.slug}><a data-spot href={`/directory/listing/${f.slug}`} className="block rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5"><b className="block text-[15.5px] leading-snug">{f.name}</b><span className="text-[13px] text-gray-500">{DIR_CATEGORIES.find((c) => c.slug === f.category)?.name} · {f.city}</span></a></li>)}
            </ul>
          </section>
        )}
        {!q && featured.length > 0 && (
          <section className="mb-12">
            <H2>Featured businesses</H2>
            <div className="mt-5 grid gap-5 md:grid-cols-2">{collapseChains(featured).map((b) => <BizCard key={b.id} b={b} acc={acc} showCity tz={tz} />)}</div>
          </section>
        )}
        {!q && (
          <section className="mb-12 overflow-hidden rounded-3xl shadow-sm ring-1 ring-black/5 md:grid md:grid-cols-[38%_1fr]" data-fx="reveal">
            <div className="p-7 text-white" style={{ background: ink }}>
              <p className="pf-display text-[30px] font-black leading-tight">The Express Score</p>
              <p className="mt-2 text-[15px] opacity-90">One number from 0 to 100 on every business. Nobody can pay for it.</p>
            </div>
            <ol className="grid gap-5 bg-white p-7 sm:grid-cols-3">
              {[["55", "Reader reviews", "Stars from readers who confirmed their email."], ["30", "Complete profile", "Hours, phone, website, description and photo."], ["15", "Confirmed owner", "The owner claimed and checks the listing."]].map(([n, t, d]) => <li key={t}><span className="pf-display text-[34px] font-black" style={{ color: acc }}>{n}</span><span className="text-[13px] text-gray-500"> points</span><b className="block text-[16px]">{t}</b><span className="text-[14px] text-gray-600">{d}</span></li>)}
            </ol>
          </section>
        )}
        {!q && (
          <section className="mb-10" data-fx="reveal">
            <H2>For business owners</H2>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {([["Free listing", "$0", "Your page with hours, phone, photos and reviews, plus a free marketing kit. Customers can message you.", "/directory/join", "Add my business"],
                ...(["spotlight", "pro_ai"].map((id) => { const o = catalog(site.name).find((x) => x.id === id)!; return [o.name, priceLabel(o), o.blurb, o.href, id === "spotlight" ? "Get Spotlight" : "Open my account"] as const; }))] as const).map(([t, price, d, href, cta], i) => (
                <div key={t} data-spot className={`rounded-3xl bg-white p-6 shadow-sm ${i === 1 ? "ring-2" : "ring-1 ring-black/5"}`} style={i === 1 ? { ["--tw-ring-color" as string]: acc } as React.CSSProperties : undefined}>
                  <b className="pf-display block text-[22px]">{t}</b>
                  <p className="pf-display mt-1 text-[30px] font-black" style={{ color: acc }}>{price}</p>
                  <p className="mt-2 text-[14.5px] text-gray-700">{d}</p>
                  <a href={href} className="pf-btn mt-4 inline-block rounded-full px-5 py-2.5 text-[14px] font-black text-white" style={{ background: i === 1 ? acc : ink }}>{cta} ›</a>
                </div>
              ))}
            </div>
            <p className="mt-4 text-[14.5px]">Also: {catalog(site.name).filter((o) => o.group === "news").map((o, k) => <span key={o.id}>{k ? " · " : ""}<a href={o.href} className="font-bold underline">{o.name} ({priceLabel(o)})</a></span>)} · <a href="/directory/for-owners" className="font-black underline" style={{ color: acc }}>See everything we offer ›</a></p>
          </section>
        )}
        <OsmCredit />
      </main>
      </div>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
