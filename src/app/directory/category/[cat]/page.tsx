import DirectoryNav from "@/components/directory/DirectoryNav";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { siteFromHeaders } from "@/lib/topic-page";
import { topCities, listBusinesses, collapseChains, categoryPhoto } from "@/lib/directory";
import pool from "@/lib/db";
import { catBySlug } from "@/lib/directory-categories";
import { mockupOf } from "@/config/design-cfg";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";
import { BizCard, Crumbs, OsmCredit, PhotoHero } from "@/components/directory/parts";

/** "{Category} in {State}": the towns that have them, plus the top listings statewide. */
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { cat: string } }): Promise<Metadata> {
  const site = siteFromHeaders();
  const cat = catBySlug(params.cat);
  if (!cat) return {};
  const cities = await topCities(site.slug, 200, cat.slug);
  const n = cities.reduce((a, c) => a + c.n, 0);
  return {
    title: `${cat.name} in ${site.state}: Find One Near You`,
    description: `${n} ${cat.name.toLowerCase()} across ${site.state}, town by town, with phone numbers, hours and reader reviews. From ${site.name}.`,
    alternates: { canonical: `https://${site.domain}/directory/category/${cat.slug}` },
    robots: n >= 5 ? undefined : { index: false, follow: true },
  };
}

export default async function StateCategory({ params }: { params: { cat: string } }) {
  const site = siteFromHeaders();
  const cat = catBySlug(params.cat);
  if (!cat) notFound();
  const [cities, top, photo, { rows: st }] = await Promise.all([
    topCities(site.slug, 300, cat.slug), listBusinesses(site.slug, { category: cat.slug, limit: 12 }), categoryPhoto(cat.slug).catch(() => null),
    pool.query(`SELECT count(*) FILTER (WHERE claimed)::int AS owners, count(*) FILTER (WHERE rating_count > 0)::int AS reviewed,
                       count(*) FILTER (WHERE hours ~* '24/7|24 hours|00:00-24:00')::int AS h24
                  FROM businesses WHERE site_slug = $1 AND category = $2 AND status = 'active'`, [site.slug, cat.slug]).catch(() => ({ rows: [{ owners: 0, reviewed: 0, h24: 0 }] })),
  ]);
  const m = mockupOf(site.slug);
  const ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  const total = cities.reduce((a, c) => a + c.n, 0), s0 = st[0] as { owners: number; reviewed: number; h24: number };
  const big = cities.slice(0, 12), max = big[0]?.n || 1;
  const rest = cities.slice(12).sort((a, b) => a.city.localeCompare(b.city));
  const letters = Array.from(new Set(rest.map((c) => c.city[0].toUpperCase())));
  const low = cat.name.toLowerCase();
  const faq: [string, string][] = [
    [`How many ${low} are listed in ${site.state}?`, `${total.toLocaleString("en-US")} ${low} in ${cities.length} ${site.state} towns${s0.owners ? `, ${s0.owners} confirmed by their owners` : ""}.`],
    ...(big[0] ? [[`Which ${site.state} town has the most ${low}?`, `${big[0].city}, with ${big[0].n} listed${big[1] ? `, followed by ${big[1].city} (${big[1].n})${big[2] ? ` and ${big[2].city} (${big[2].n})` : ""}` : ""}.`] as [string, string]] : []),
    [`How do I find a good ${cat.one} near me?`, `Pick your town above: every ${cat.one} there is ranked by the Express Score (verified reader reviews, a complete profile and a confirmed owner), with phone, hours and directions. You can also ask up to 3 of them for a free quote at once.`],
    [`Is listing a ${cat.one} free?`, `Yes. Any ${cat.one} in ${site.state} can be listed or claimed free in about two minutes.`],
  ];
  return (
    <>
      <Header site={site} />
      <DirectoryNav site={site} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }) }} />
      <PhotoHero photo={photo?.url} ink={ink} acc={acc} kicker={`${site.name} · Business guide`}
        crumbs={<Crumbs domain={site.domain} items={[["Directory", "/directory"], [cat.name, `/directory/category/${cat.slug}`]]} />}
        title={<><span aria-hidden>{cat.icon} </span>{cat.name} in {site.state}</>}
        sub={<>
          <p>{total.toLocaleString("en-US")} {low} in {cities.length} towns, with phone numbers, hours and reviews from real readers.</p>
          <form action="/directory" className="mt-5 flex max-w-[560px] overflow-hidden rounded-2xl bg-white p-1.5 shadow-xl">
            <input type="hidden" name="q" value={low} />
            <input name="where" list="cat-towns" placeholder={`Your town, e.g. ${big[0]?.city || "Austin"}`} className="min-w-0 flex-1 px-4 text-[16px] text-gray-900 outline-none" aria-label="Town" />
            <datalist id="cat-towns">{cities.slice(0, 200).map((c) => <option key={c.city_slug} value={c.city} />)}</datalist>
            <button className="rounded-xl px-5 py-3 text-[15px] font-black text-white" style={{ background: acc }}>Find {low}</button>
          </form>
          <div className="mt-6 flex flex-wrap gap-x-8 gap-y-3">
            {([[total, low], [cities.length, "towns"], [s0.owners, "verified owners"], ...(s0.h24 ? [[s0.h24, "open 24 hours"]] : [])] as [number, string][]).map(([n, l]) => (
              <div key={l}><p className="text-[30px] font-black leading-none">{n.toLocaleString("en-US")}</p><p className="mt-1 text-[12px] font-bold uppercase tracking-wider opacity-75">{l}</p></div>
            ))}
          </div>
        </>} />
      <div className="bg-[#f6f5f1]">
        <main className="mx-auto max-w-[1160px] px-4 py-10">
          {cities.length ? (<>
            <p className="text-[12.5px] font-black uppercase tracking-[.2em]" style={{ color: acc }}>Where to look</p>
            <h2 className="mt-1 font-serif text-[28px] font-black md:text-[36px]">Top towns for {low}</h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {big.map((c, i) => (
                <a key={c.city_slug} href={`/directory/${c.city_slug}/${cat.slug}`} className="group rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:ring-black/20">
                  <div className="flex items-baseline justify-between gap-2"><span className="font-serif text-[19px] font-black leading-tight">{c.city}</span><span className="text-[13px] font-bold text-gray-400">#{i + 1}</span></div>
                  <p className="mt-1 text-[14px] text-gray-600"><b className="text-gray-900">{c.n}</b> {c.n === 1 ? cat.one : low}</p>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full" style={{ width: `${Math.max(8, (c.n / max) * 100)}%`, background: acc }} /></div>
                  <p className="mt-3 text-[13.5px] font-bold" style={{ color: acc }}>See all ›</p>
                </a>
              ))}
            </div>
            {rest.length > 0 && (
              <section className="mt-10 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5 md:p-7">
                <h2 className="font-serif text-[24px] font-black md:text-[28px]">Every town, A to Z</h2>
                <nav className="mt-3 flex flex-wrap gap-1.5">{letters.map((l) => <a key={l} href={`#t-${l}`} className="grid h-8 w-8 place-items-center rounded-full bg-gray-100 text-[13px] font-black hover:bg-gray-900 hover:text-white">{l}</a>)}</nav>
                <div className="mt-5 columns-2 gap-6 sm:columns-3 lg:columns-4">
                  {letters.map((l) => (
                    <div key={l} id={`t-${l}`} className="mb-4 break-inside-avoid scroll-mt-24">
                      <p className="mb-1 text-[13px] font-black" style={{ color: acc }}>{l}</p>
                      {rest.filter((c) => c.city[0].toUpperCase() === l).map((c) => (
                        <a key={c.city_slug} href={`/directory/${c.city_slug}/${cat.slug}`} className="flex justify-between gap-2 py-1 text-[14.5px] text-gray-800 hover:underline"><span>{c.city}</span><span className="text-gray-400">{c.n}</span></a>
                      ))}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>) : <p className="text-[17px]">No {low} listed yet. <a href="/directory/join" className="font-bold underline">Add yours free</a>.</p>}
          {top.length > 0 && <section className="mt-12"><h2 className="font-serif text-[26px] font-black md:text-[32px]">Featured {low} in {site.state}</h2><div className="mt-5 grid gap-5 md:grid-cols-2">{collapseChains(top).map((b) => <BizCard key={b.id} b={b} acc={acc} showCity />)}</div></section>}
          <section className="mt-12 grid gap-6 lg:grid-cols-[1fr_1fr]">
            <div>
              <h2 className="font-serif text-[26px] font-black md:text-[32px]">Questions people ask</h2>
              <div className="mt-4 divide-y divide-gray-200 rounded-2xl bg-white px-5 shadow-sm ring-1 ring-black/5">
                {faq.map(([q, a]) => <details key={q} className="group py-4"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[16px] font-bold">{q}<span className="text-[20px] transition group-open:rotate-45" style={{ color: acc }}>+</span></summary><p className="mt-2 text-[15px] text-gray-700">{a}</p></details>)}
              </div>
            </div>
            <div className="flex flex-col justify-center rounded-3xl p-6 text-white md:p-8" style={{ background: `linear-gradient(120deg, ${acc}, ${ink})` }}>
              <p className="font-serif text-[26px] font-black leading-tight md:text-[32px]">Run a {cat.one} in {site.state}?</p>
              <p className="mt-2 text-[16px] text-white/85">Claim your listing free: add photos, hours and services, answer customer questions and get quote requests.</p>
              <a href="/directory/join" className="mt-5 self-start rounded-full bg-white px-6 py-3 text-[15px] font-black text-gray-900 shadow-lg transition hover:-translate-y-0.5">List it free ›</a>
            </div>
          </section>
          <div className="mt-8"><OsmCredit /></div>
        </main>
      </div>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
