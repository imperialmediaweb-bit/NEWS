import Shopfront, { artUrl } from "@/components/directory/Shopfront";
import DirectoryNav from "@/components/directory/DirectoryNav";
import DirBannerView from "@/components/directory/DirBannerView";
import DotMap from "@/components/directory/DotMap";
import { upcomingEvents, eventLd } from "@/lib/business-events";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { siteFromHeaders } from "@/lib/topic-page";
import { categoryCounts, listBusinesses, collapseChains, cityLeaders } from "@/lib/directory";
import { DIR_CATEGORIES, DIR_GROUPS } from "@/lib/directory-categories";
import { mockupOf } from "@/config/design-cfg";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";
import { BizCard, Crumbs, OsmCredit } from "@/components/directory/parts";
import { CityHero, LeaderBoards, HowRanked } from "@/components/directory/CityGuide";
import pool from "@/lib/db";
import { guideFor, guideTopics } from "@/lib/city-guides";

/** "Local businesses in {City}": every category with listings in that town. */
export const dynamic = "force-dynamic";

async function load(city: string) {
  const site = siteFromHeaders();
  const counts = await categoryCounts(site.slug, city);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  if (!total) return null;
  const [top, leaders, { rows: v }] = await Promise.all([
    listBusinesses(site.slug, { city, limit: 8 }), cityLeaders(site.slug, city),
    pool.query(`SELECT COUNT(*)::int n FROM businesses WHERE site_slug = $1 AND city_slug = $2 AND status = 'active' AND claimed`, [site.slug, city]).catch(() => ({ rows: [{ n: 0 }] })),
  ]);
  const cityName = top[0]?.city || city;
  // real numbers for the "questions people ask" block and the city's trending list
  const events = await upcomingEvents({ site: site.slug, citySlug: city }, 6).catch(() => []);
  const [{ rows: facts }, { rows: trending }] = await Promise.all([
    pool.query(`SELECT count(*) FILTER (WHERE hours ~* '24/7|24 hours|00:00-24:00')::int AS h24,
                       count(*) FILTER (WHERE created_at > now() - interval '30 days')::int AS fresh,
                       count(*) FILTER (WHERE phone IS NOT NULL AND phone <> '')::int AS phones
                  FROM businesses WHERE site_slug = $1 AND city_slug = $2 AND status = 'active'`, [site.slug, city]).catch(() => ({ rows: [{ h24: 0, fresh: 0, phones: 0 }] })),
    pool.query(`SELECT b.*, count(*)::int AS views FROM page_views pv JOIN sites s ON s.id = pv.site_id
       JOIN businesses b ON b.site_slug = s.slug AND pv.path = '/directory/listing/' || b.slug
      WHERE s.slug = $1 AND b.city_slug = $2 AND pv.created_at > now() - interval '30 days' AND b.status = 'active'
      GROUP BY b.id ORDER BY views DESC LIMIT 4`, [site.slug, city]).catch(() => ({ rows: [] })),
  ]);
  return { site, counts, total, top, leaders, verified: v[0]?.n || 0, cityName, facts: facts[0] as { h24: number; fresh: number; phones: number }, trending: trending as typeof top, events };
}

export async function generateMetadata({ params }: { params: { city: string } }): Promise<Metadata> {
  const d = await load(params.city);
  if (!d) return { robots: { index: false } };
  return {
    title: `${d.cityName} Business Guide ${new Date().getFullYear()}: Top-Rated Local Businesses | ${d.site.name}`,
    description: `${d.total} local businesses in ${d.cityName}, ${d.site.state}: restaurants, plumbers, dentists, auto repair, salons and more, with phone numbers, hours and reviews.`,
    alternates: { canonical: `https://${d.site.domain}/directory/${params.city}` },
    robots: d.total >= 5 ? undefined : { index: false, follow: true },
  };
}

export default async function CityDirectory({ params }: { params: { city: string } }) {
  const d = await load(params.city);
  if (!d) notFound();
  const { site, counts, total, top, leaders, verified, cityName, facts, trending, events } = d;
  const m = mockupOf(site.slug);
  const guide = guideFor(site.slug, params.city);
  const ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  return (
    <>
      <DirectoryNav site={site} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([
        { "@context": "https://schema.org", "@type": "CollectionPage", name: `${cityName} Business Guide`, url: `https://${site.domain}/directory/${params.city}`, about: { "@type": "City", name: cityName, containedInPlace: { "@type": "State", name: site.state } },
          hasPart: leaders.slice(0, 12).map((l) => ({ "@type": "ItemList", name: `Best ${DIR_CATEGORIES.find((c) => c.slug === l.category)?.name.toLowerCase() || l.category} in ${cityName}`, url: `https://${site.domain}/directory/best/${params.city}/${l.category}`,
            itemListElement: l.top.map((b, i) => ({ "@type": "ListItem", position: i + 1, name: b.name, url: `https://${site.domain}/directory/listing/${b.slug}` })) })) },
        { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [
          { "@type": "Question", name: `How are businesses in ${cityName} ranked?`, acceptedAnswer: { "@type": "Answer", text: `By the Express Score from 0 to 100: verified reader reviews up to 55 points, a complete profile up to 30 and a verified owner 15. Payment never changes the score; sponsored places are labelled.` } },
          { "@type": "Question", name: `How many local businesses are listed in ${cityName}?`, acceptedAnswer: { "@type": "Answer", text: `${total.toLocaleString("en-US")} businesses in ${cityName}, ${site.state}, across ${Object.keys(counts).length} fields.` } },
          { "@type": "Question", name: `How do I get quotes from local businesses in ${cityName}?`, acceptedAnswer: { "@type": "Answer", text: `Open the field you need (for example plumbers) in the ${cityName} guide and describe the job once; up to 3 local businesses receive it and contact you. It is free.` } },
        ] },
      ]) }} />
      <CityHero city={cityName} state={site.state} total={total} ranked={leaders.length} verified={verified} ink={ink} acc={acc} photo={artUrl(site.slug, "hero", 1536)}
        popular={leaders.slice(0, 6).map((l) => { const c = DIR_CATEGORIES.find((x) => x.slug === l.category); return { slug: l.category, name: c?.name || l.category, icon: c?.icon || "" }; })}
        crumbs={<Crumbs domain={site.domain} items={[["Directory", "/directory"], [cityName, `/directory/${params.city}`]]} />} />
      <div className="bg-white" style={{ "--ink": ink, "--acc": acc } as React.CSSProperties}>
        <div className="mx-auto grid max-w-[1160px] gap-3 px-4 pt-6 sm:grid-cols-2 lg:grid-cols-4">
          {([
            [`/directory/${params.city}/open-now`, "🟢", `Open now in ${cityName}`, "Restaurants, pharmacies, shops and services open this minute."],
            [`/directory/${params.city}/${counts.plumbers ? "plumbers" : leaders[0]?.category || "restaurants"}#quotes`, "📝", "Get 3 free quotes", "Describe the job once; up to 3 local businesses reply."],
            ["#boards", "🏆", `Best of ${cityName}`, "Top-rated, field by field, by the Express Score."],
            ["#questions", "💬", "Questions people ask", `Quick answers about businesses in ${cityName}.`],
          ] as const).map(([href, ic, t, dsc]) => (
            <a key={t} href={href} className="group flex items-start gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:ring-black/20">
              <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-[20px]" style={{ background: `${acc}14` }}>{ic}</span>
              <span><b className="font-serif block text-[18px] leading-tight">{t} <span className="opacity-40">›</span></b><span className="mt-0.5 block text-[13.5px] text-gray-600">{dsc}</span></span>
            </a>
          ))}
        </div>
        <div className="mx-auto max-w-[1160px] px-4 pb-10"><DirBannerView site={site.slug} city={params.city} acc={acc} /></div>
        {guide?.published && (
          <section className="mx-auto max-w-[1160px] px-4 pb-10">
            <h2 className="font-serif text-[26px] font-black md:text-[32px]"><a href={`/guide/${guide.slug}`}>{guide.name} Express Guide</a></h2>
            <p className="mt-1 text-[15px] text-gray-600">Visiting, or showing someone around? Prices, parking and what is on.</p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {guideTopics(guide).map((t) => <li key={t.slug}><a href={`/guide/${guide.slug}/${t.slug}`} className="block rounded-md border border-gray-300 bg-white px-4 py-2.5 text-[15px] font-bold hover:border-black">{t.label}</a></li>)}
            </ul>
          </section>
        )}
        <div id="boards" className="scroll-mt-24" />
        <LeaderBoards leaders={leaders} city={cityName} citySlug={params.city} acc={acc} shop={(c) => <Shopfront site={site.slug} cat={c} name={DIR_CATEGORIES.find((x) => x.slug === c)?.name || c} />} />
        {trending.length >= 2 && (
          <section className="mx-auto max-w-[1160px] px-4 pb-12">
            <h2 className="font-serif text-[26px] font-black md:text-[32px]">🔥 Trending in {cityName}</h2>
            <p className="mt-1 text-[15px] text-gray-600">The listings readers opened most this month.</p>
            <div className="mt-5 grid gap-5 md:grid-cols-2">{collapseChains(trending).map((b) => <BizCard key={b.id} b={b} acc={acc} />)}</div>
          </section>
        )}
        {events.length > 0 && (
          <section className="mx-auto max-w-[1160px] px-4 pb-12">
            <h2 className="font-serif text-[26px] font-black md:text-[32px]">📅 Coming up in {cityName}</h2>
            <p className="mt-1 text-[15px] text-gray-600">Openings, sales and events posted by local businesses.</p>
            <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {events.map((e) => { const dt = new Date(e.starts_on + "T12:00:00Z"); return (
                <a key={e.id} href={`/directory/listing/${e.slug}#events`} className="flex gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5 transition hover:-translate-y-0.5">
                  <div className="grid w-14 shrink-0 place-items-center rounded-xl py-2 text-white" style={{ background: acc }}><span className="text-[11px] font-black uppercase">{dt.toLocaleString("en-US", { month: "short", timeZone: "UTC" })}</span><span className="text-[22px] font-black leading-none">{dt.getUTCDate()}</span></div>
                  <div className="min-w-0"><p className="text-[16px] font-black leading-snug">{e.title}</p><p className="text-[13.5px] text-gray-600">{e.name}{e.time_text ? ` · ${e.time_text}` : ""}</p></div>
                </a>); })}
            </div>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(events.map((e) => eventLd(e, site.domain, site.state))) }} />
          </section>
        )}
        <section id="questions" className="mx-auto grid max-w-[1160px] scroll-mt-24 gap-6 px-4 pb-12 lg:grid-cols-[1fr_1fr]">
          <div className="rounded-3xl p-5 text-white" style={{ background: ink }}>
            <p className="text-[12.5px] font-black uppercase tracking-[.2em] opacity-75">Map of {cityName}</p>
            <DotMap site={site.slug} towns={[]} acc={acc} city={params.city} />
          </div>
          <div>
            <h2 className="font-serif text-[26px] font-black md:text-[32px]">Questions people ask about {cityName}</h2>
            <div className="mt-4 divide-y divide-gray-200 rounded-2xl bg-white px-5 shadow-sm ring-1 ring-black/5">
              {([
                [`How many local businesses are listed in ${cityName}?`, `${total.toLocaleString("en-US")} businesses in ${cityName}, ${site.state}${facts.phones ? `, ${facts.phones.toLocaleString("en-US")} of them with a phone number` : ""}. ${verified ? `${verified} are confirmed by their owners.` : ""}`],
                ...(leaders[0]?.top[0] ? [[`What is the top-rated ${DIR_CATEGORIES.find((c) => c.slug === leaders[0].category)?.one || "business"} in ${cityName}?`, `Right now ${leaders[0].top[0].name}, by the Express Score (verified reader reviews, a complete profile and a confirmed owner). The list updates as new reviews come in.`]] : []),
                ...(facts.h24 ? [[`What is open 24 hours in ${cityName}?`, `${facts.h24} listed businesses say they are open 24 hours. See everything open at this minute on the Open now page.`]] : []),
                [`How do I get quotes from local businesses in ${cityName}?`, `Open the field you need, describe the job once in the free quote form, and up to 3 local businesses get it and contact you. It costs nothing.`],
                [`Is listing a business in ${cityName} free?`, `Yes. Any ${cityName} business can be listed or claimed free in about two minutes; ${facts.fresh ? `${facts.fresh} were added in the last 30 days.` : "it is checked by our staff before going live."}`],
              ] as [string, string][]).map(([qq, aa]) => (
                <details key={qq} className="group py-4" open={false}>
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[16px] font-bold">{qq}<span className="text-[20px] transition group-open:rotate-45" style={{ color: acc }}>+</span></summary>
                  <p className="mt-2 text-[15px] text-gray-700">{aa}</p>
                </details>
              ))}
            </div>
            <p className="mt-2 text-[13px] text-gray-500">Updated {new Date().toLocaleString("en-US", { month: "long", year: "numeric" })}.</p>
          </div>
        </section>
        <section className="mx-auto max-w-[1160px] px-4 pb-12">
          <p className="text-[12.5px] font-black uppercase tracking-[.2em]" style={{ color: acc }}>Explore {cityName}</p>
          <h2 className="mt-1 font-serif text-[28px] font-black md:text-[36px]">Every field, every business</h2>
          <div className="mt-6 space-y-6">
            {DIR_GROUPS.map((g) => {
              const cats = DIR_CATEGORIES.filter((c) => c.group === g && counts[c.slug]);
              if (!cats.length) return null;
              return (
                <div key={g}>
                  <h3 className="pf-display text-[23px] font-black" style={{ color: ink }}>{g}</h3>
                  <div className="ms-street mt-3">
                    {cats.map((c) => (
                      <a key={c.slug} href={`/directory/${params.city}/${c.slug}`}>
                        <Shopfront site={site.slug} cat={c.slug} name={c.name} />
                        <span className="ms-count">{counts[c.slug]}</span>
                        <span className="ms-name">{c.name}</span>
                      </a>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
        <section className="mx-auto max-w-[1160px] px-4 pb-12">
          <h2 className="font-serif text-[26px] font-black md:text-[32px]">Featured in {cityName}</h2>
          <div className="mt-5 grid gap-5 md:grid-cols-2">{collapseChains(top).map((b) => <BizCard key={b.id} b={b} acc={acc} />)}</div>
        </section>
        <section className="mx-auto max-w-[1160px] px-4 pb-12">
          <div className="flex flex-col items-start justify-between gap-4 rounded-3xl p-6 text-white md:flex-row md:items-center md:p-8" style={{ background: `linear-gradient(120deg, ${acc}, ${ink})` }}>
            <div><p className="font-serif text-[24px] font-black md:text-[30px]">Own a business in {cityName}?</p><p className="mt-1 text-[16px] text-white/85">Claim your listing free, see your place in the city and get a website built for you.</p></div>
            <a href="/directory/join" className="shrink-0 rounded-full bg-white px-6 py-3 text-[15px] font-black text-gray-900 shadow-lg transition hover:-translate-y-0.5">Claim it free ›</a>
          </div>
        </section>
        <HowRanked acc={acc} />
        <div className="mx-auto max-w-[1160px] px-4 pb-10"><OsmCredit /></div>
      </div>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
