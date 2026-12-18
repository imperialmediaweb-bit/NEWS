import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { siteFromHeaders } from "@/lib/topic-page";
import { listBusinesses, categoryCounts, topCities, ratingOf, bizHref, collapseChains, categoryPhoto } from "@/lib/directory";
import { catBySlug, DIR_CATEGORIES } from "@/lib/directory-categories";
import { parseHours, openNow } from "@/lib/opening-hours";
import { TZ } from "@/config/timezones";
import ProfileFx from "@/components/directory/ProfileFx";
import { rcPhase, rcPath, RC_YEAR, RC_MIN_LISTED } from "@/lib/readers-choice";
import { mockupOf } from "@/config/design-cfg";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";
import { BizCard, Crumbs, OsmCredit, PhotoHero } from "@/components/directory/parts";
import QuoteForm from "@/components/directory/QuoteForm";

/**
 * "{Category} in {City}, {State}": the page people land on from searches like
 * "plumbers in Billings". Real listings only; indexed from 3 businesses up.
 */
export const dynamic = "force-dynamic";

async function load(city: string, category: string) {
  const site = siteFromHeaders();
  const cat = catBySlug(category);
  if (!cat) return null;
  const list = await listBusinesses(site.slug, { city, category, limit: 60 });
  if (!list.length) return { site, cat, list, cityName: null as string | null };
  return { site, cat, list, cityName: list[0].city };
}
const month = () => new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" });

export async function generateMetadata({ params }: { params: { city: string; category: string } }): Promise<Metadata> {
  const d = await load(params.city, params.category);
  if (!d?.cityName) return { robots: { index: false } };
  const n = d.list.length;
  return {
    title: `${d.cat.name} in ${d.cityName}, ${d.site.stateAbbr}: Phone, Hours & Reviews (${new Date().getFullYear()})`,
    description: `${n} ${d.cat.name.toLowerCase()} in ${d.cityName}, ${d.site.state} with phone numbers, addresses, hours, websites and reader reviews. Updated ${month()}.`,
    alternates: { canonical: `https://${d.site.domain}/directory/${params.city}/${params.category}` },
    robots: n >= 3 ? undefined : { index: false, follow: true },
  };
}

export default async function CityCategory({ params, searchParams }: { params: { city: string; category: string }; searchParams: { f?: string } }) {
  const d = await load(params.city, params.category);
  if (!d?.cityName) notFound();
  const { site, cat, list, cityName } = d;
  const tz = TZ[site.state] || "America/New_York";
  // filters work on the listings' own data: open at this minute, weekend hours, reader reviews, a confirmed owner
  const isOpen = (b: (typeof list)[number]) => { const w = parseHours(b.hours); return !!w && openNow(w, tz).open; };
  const weekend = (b: (typeof list)[number]) => { const w = parseHours(b.hours); return !!w && (w[5].length > 0 || w[6].length > 0); };
  const FILTERS: Array<[string, string, (b: (typeof list)[number]) => boolean]> = [["open", "Open now", isOpen], ["weekend", "Open weekends", weekend], ["reviewed", "Has reviews", (b) => b.rating_count > 0], ["owner", "Owner confirmed", (b) => b.claimed]];
  const active = FILTERS.find(([k]) => k === searchParams.f);
  const shownList = active ? list.filter(active[2]) : list;
  const [counts, nearby, photo] = await Promise.all([categoryCounts(site.slug, params.city), topCities(site.slug, 14, cat.slug), categoryPhoto(cat.slug).catch(() => null)]);
  const m = mockupOf(site.slug);
  const ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  const rated = list.filter((b) => b.rating_count > 0).sort((a, b) => (ratingOf(b) || 0) - (ratingOf(a) || 0));
  const withWeb = list.filter((b) => b.website).length, withPhone = list.filter((b) => b.phone).length;
  const faqs: Array<[string, string]> = [
    [`How many ${cat.name.toLowerCase()} are in ${cityName}?`, `The ${site.name} directory lists ${list.length} ${cat.name.toLowerCase()} in ${cityName}, ${site.state}; ${withPhone} have a phone number listed and ${withWeb} have a website.`],
    rated.length
      ? [`Which ${cat.name.toLowerCase()} in ${cityName} have the best reviews?`, `Based on reader reviews on ${site.name}: ${rated.slice(0, 3).map((b) => `${b.name} (${ratingOf(b)} stars, ${b.rating_count} review${b.rating_count === 1 ? "" : "s"})`).join("; ")}.`]
      : [`Are there reviews of ${cat.name.toLowerCase()} in ${cityName}?`, `Not yet. Readers can review any business on its page; reviews are published after the reviewer confirms their email.`],
    // facts read from the listings themselves: weekend and 24-hour openings, the ZIP codes covered
    ...((): Array<[string, string]> => {
      const out: Array<[string, string]> = [];
      const weeks = list.map((b) => ({ b, w: parseHours(b.hours) })).filter((x) => x.w);
      if (weeks.length >= 2) {
        const sat = weeks.filter((x) => x.w![5].length).map((x) => x.b.name), sun = weeks.filter((x) => x.w![6].length).map((x) => x.b.name);
        const allDay = weeks.filter((x) => x.w!.every((d) => d.some(([a, z]) => a === 0 && z === 1440))).map((x) => x.b.name);
        const names = (a: string[]) => (a.length > 4 ? `${a.slice(0, 4).join(", ")} and ${a.length - 4} more` : a.join(", "));
        out.push([`Which ${cat.name.toLowerCase()} in ${cityName} are open on weekends?`, sat.length || sun.length
          ? `Of the ${weeks.length} with opening hours listed, ${sat.length} open on Saturday${sat.length ? ` (${names(sat)})` : ""} and ${sun.length} on Sunday${sun.length ? ` (${names(sun)})` : ""}. Check the listing before you go; owners update their own hours.`
          : `None of the ${weeks.length} with opening hours listed open on weekends, according to their listings.`]);
        if (allDay.length) out.push([`Are any ${cat.name.toLowerCase()} in ${cityName} open 24 hours?`, `Yes: ${names(allDay)}, according to ${allDay.length === 1 ? "its listing" : "their listings"}.`]);
      }
      const zips = Array.from(new Set(list.map((b) => String(b.zip || "").slice(0, 5)).filter((z) => /^\d{5}$/.test(z)))).sort();
      if (zips.length >= 2) out.push([`Which ${cityName} ZIP codes do these listings cover?`, `${zips.slice(0, 12).join(", ")}${zips.length > 12 ? ` and ${zips.length - 12} more` : ""}.`]);
      return out;
    })(),
    [`How do I add my business to this list?`, `Owners can add or claim a listing for free on ${site.name}. Business Spotlight puts a business at the top of the list for 12 months, with a profile article.`],
  ];
  const ld = [
    { "@context": "https://schema.org", "@type": "ItemList", name: `${cat.name} in ${cityName}, ${site.state}`, numberOfItems: list.length,
      itemListElement: list.slice(0, 30).map((b, i) => ({ "@type": "ListItem", position: i + 1, url: `https://${site.domain}${bizHref(b)}`, name: b.name })) },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ];
  const others = DIR_CATEGORIES.filter((c) => c.slug !== cat.slug && (counts[c.slug] || 0) > 0).slice(0, 18);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <ProfileFx />
      <Header site={site} />
      <PhotoHero photo={photo?.url} ink={ink} acc={acc} kicker={`Updated ${month()}`}
        crumbs={<Crumbs domain={site.domain} items={[["Directory", "/directory"], [cityName!, `/directory/${params.city}`], [cat.name, `/directory/${params.city}/${cat.slug}`]]} />}
        title={<>{cat.name} in {cityName}</>}
        sub={<>
          <p>{list.length} local {list.length === 1 ? cat.one : cat.name.toLowerCase()} in {cityName}, {site.state}, with phone numbers, addresses, hours and reader reviews.</p>
          {list.length >= 5 && rated.length >= 3 && <a href={`/directory/best/${params.city}/${cat.slug}`} className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[15px] font-black text-gray-900 shadow-lg transition hover:-translate-y-0.5">🏆 See the top 10 {cat.name.toLowerCase()} ›</a>}
        </>} />
      <div className="bg-[#f6f5f1]">
      <main className="mx-auto max-w-[1100px] px-4 py-9">
        {rcPhase() === "open" && list.length >= RC_MIN_LISTED && <a href={rcPath(params.city, cat.slug)} className="mb-6 flex items-center gap-3 rounded-2xl p-4 text-white shadow-sm" style={{ background: ink }}><span className="text-[26px]">🏆</span><span className="text-[16px] font-black">Vote for the best {cat.name.toLowerCase()} in {cityName}: Readers&apos; Choice {RC_YEAR}</span><span className="ml-auto shrink-0 rounded-full px-4 py-2 text-[14px] font-black" style={{ background: acc }}>Vote ›</span></a>}
        <div className="mb-6"><QuoteForm category={cat.slug} categoryName={cat.name} one={cat.one} city={cityName!} citySlug={params.city} siteName={site.name} acc={acc} /></div>
        <nav className="mb-5 flex flex-wrap gap-2" aria-label="Filter">
          <a href={`/directory/${params.city}/${cat.slug}`} className={`rounded-full border px-4 py-1.5 text-[14px] font-bold ${active ? "border-gray-300 bg-white" : "border-gray-900 bg-gray-900 text-white"}`}>All · {list.length}</a>
          {FILTERS.map(([k, label, fn]) => { const n = list.filter(fn).length; return n ? <a key={k} rel="nofollow" href={`/directory/${params.city}/${cat.slug}?f=${k}`} className={`rounded-full border px-4 py-1.5 text-[14px] font-bold ${active?.[0] === k ? "border-gray-900 bg-gray-900 text-white" : "border-gray-300 bg-white hover:border-gray-900"}`}>{k === "open" && <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-emerald-500" />}{label} · {n}</a> : null; })}
        </nav>
        {active && !shownList.length && <p className="rounded-2xl bg-white p-5 text-[16px] shadow-sm">No {cat.name.toLowerCase()} match “{active[1]}” right now. <a href={`/directory/${params.city}/${cat.slug}`} className="font-bold underline">See all {list.length}</a>.</p>}
        <div className="grid gap-5">{collapseChains(shownList).map((b) => <BizCard key={b.id} b={b} acc={acc} tz={tz} />)}</div>
        <aside className="mt-8 flex flex-col items-start justify-between gap-3 p-5 text-white sm:flex-row sm:items-center" style={{ background: ink }}>
          <p className="text-[16px]"><b>Are you a {cat.one} in {cityName}?</b> Claim your listing free, or get to the top with Business Spotlight.</p>
          <a href="/directory/join" className="shrink-0 px-5 py-2.5 font-black" style={{ background: acc }}>Add or claim ›</a>
        </aside>
        <section className="mt-10">
          <h2 className="pf-display text-[24px] font-black">Questions about {cat.name.toLowerCase()} in {cityName}</h2>
          <div className="mt-3 divide-y border-y bg-white">
            {faqs.map(([q, a]) => <details key={q} className="group p-4"><summary className="cursor-pointer text-[16.5px] font-bold">{q}</summary><p className="mt-2 text-[15.5px] text-gray-700">{a}</p></details>)}
          </div>
        </section>
        {others.length > 0 && (
          <section className="mt-10"><h2 className="pf-display text-[22px] font-black">More in {cityName}</h2>
            <div className="mt-3 flex flex-wrap gap-2">{others.map((c) => <a key={c.slug} href={`/directory/${params.city}/${c.slug}`} className="border border-gray-300 bg-white px-3 py-1.5 text-[14px] font-semibold hover:border-gray-900">{c.icon} {c.name}</a>)}</div>
          </section>
        )}
        {nearby.length > 1 && (
          <section className="mt-8"><h2 className="pf-display text-[22px] font-black">{cat.name} in other {site.state} towns</h2>
            <div className="mt-3 flex flex-wrap gap-2">{nearby.filter((c) => c.city_slug !== params.city).map((c) => <a key={c.city_slug} href={`/directory/${c.city_slug}/${cat.slug}`} className="border border-gray-300 bg-white px-3 py-1.5 text-[14px] font-semibold hover:border-gray-900">{c.city} <span className="text-gray-500">{c.n}</span></a>)}</div>
          </section>
        )}
        <OsmCredit />
      </main>
      </div>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
