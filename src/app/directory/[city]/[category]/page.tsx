import DirectoryNav from "@/components/directory/DirectoryNav";
import DirBannerView from "@/components/directory/DirBannerView";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { siteFromHeaders } from "@/lib/topic-page";
import { listBusinesses, categoryCounts, topCities, ratingOf, bizHref, collapseChains } from "@/lib/directory";
import { catBySlug, DIR_CATEGORIES } from "@/lib/directory-categories";
import { parseHours, openNow } from "@/lib/opening-hours";
import { TZ } from "@/config/timezones";
import ProfileFx from "@/components/directory/ProfileFx";
import CompareTray from "@/components/directory/CompareTray";
import { BADGES, badgesFor } from "@/lib/badge-list";
import Ic from "@/components/directory/Ic";
import pool from "@/lib/db";
import { toTownOr404 } from "@/lib/town-fallback";
import { rcPhase, rcPath, RC_YEAR, RC_MIN_LISTED } from "@/lib/readers-choice";
import { mockupOf } from "@/config/design-cfg";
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
  if (!d) notFound();
  if (!d.cityName) return toTownOr404(d.site.slug, params.city);
  const { site, cat, list, cityName } = d;
  const tz = TZ[site.state] || "America/New_York";
  // filters work on the listings' own data: open at this minute, weekend hours, reader reviews, a confirmed owner
  const isOpen = (b: (typeof list)[number]) => { const w = parseHours(b.hours); return !!w && openNow(w, tz).open; };
  const weekend = (b: (typeof list)[number]) => { const w = parseHours(b.hours); return !!w && (w[5].length > 0 || w[6].length > 0); };
  const FILTERS: Array<[string, string, (b: (typeof list)[number]) => boolean]> = [["open", "Open now", isOpen], ["weekend", "Open weekends", weekend], ["reviewed", "Has reviews", (b) => b.rating_count > 0], ["owner", "Details confirmed by the business", (b) => b.claimed], ...BADGES.map(([k, ic, label]) => [`b-${k}`, `${ic} ${label}`, (b: (typeof list)[number]) => badgesFor(b as { badges?: string[] | null; claimed?: boolean }).some((x) => x[0] === k)] as [string, string, (b: (typeof list)[number]) => boolean])];
  const active = FILTERS.find(([k]) => k === searchParams.f);
  const shownList = active ? list.filter(active[2]) : list;
  const openCount = list.filter(isOpen).length;
  // the town on a map: the box around its listings that have a place
  const pts = list.filter((b) => b.lat != null && b.lon != null);
  const mapSrc = pts.length ? (() => { const la = pts.map((b) => Number(b.lat)), lo = pts.map((b) => Number(b.lon)); const pad = 0.01; return `https://www.openstreetmap.org/export/embed.html?bbox=${(Math.min(...lo) - pad).toFixed(4)},${(Math.min(...la) - pad).toFixed(4)},${(Math.max(...lo) + pad).toFixed(4)},${(Math.max(...la) + pad).toFixed(4)}&layer=mapnik`; })() : "";
  const { rows: fresh } = await pool.query<{ name: string; slug: string; category: string }>(`SELECT name, slug, category FROM businesses WHERE site_slug = $1 AND city_slug = $2 AND status = 'active' AND source = 'owner' AND created_at > now() - interval '30 days' ORDER BY created_at DESC LIMIT 6`, [site.slug, params.city]).catch(() => ({ rows: [] }));
  const [counts, nearby] = await Promise.all([categoryCounts(site.slug, params.city), topCities(site.slug, 14, cat.slug)]);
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
      <DirectoryNav site={site} quote="#quotes" />
      <PhotoHero shop={{ site: site.slug, cat: cat.slug, name: cat.name }} ink={ink} acc={acc} kicker={`Updated ${month()}`}
        crumbs={<Crumbs domain={site.domain} items={[["Directory", "/directory"], [cityName!, `/directory/${params.city}`], [cat.name, `/directory/${params.city}/${cat.slug}`]]} />}
        title={<>{cat.name} in {cityName}</>}
        sub={<>
          <p>{list.length} local {list.length === 1 ? cat.one : cat.name.toLowerCase()} in {cityName}, {site.state}, with phone numbers, addresses, hours and reader reviews.</p>
          {list.length >= 5 && rated.length >= 3 && <a href={`/directory/best/${params.city}/${cat.slug}`} className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[15px] font-black text-gray-900 shadow-lg transition hover:-translate-y-0.5">🏆 See the top 10 {cat.name.toLowerCase()} ›</a>}
        </>} />
      <div className="bg-[#f6f5f1] pb-16">
      <main className="mx-auto max-w-[1280px] px-4 py-7">
        <DirBannerView site={site.slug} city={params.city} excludeCategory={cat.slug} acc={acc} className="mb-6" />
        <nav className="-mx-4 mb-6 flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" aria-label="Filter">
          <span className="mr-1 shrink-0 text-[12px] font-black uppercase tracking-[.18em] text-gray-500">Filter</span>
          <a href={`/directory/${params.city}/${cat.slug}`} className={`shrink-0 rounded-full border px-4 py-1.5 text-[14px] font-bold ${active ? "border-gray-300 bg-white" : "border-gray-900 bg-gray-900 text-white"}`}>All · {list.length}</a>
          {FILTERS.map(([k, label, fn]) => { const n = list.filter(fn).length; return n ? <a key={k} rel="nofollow" href={`/directory/${params.city}/${cat.slug}?f=${k}`} className={`shrink-0 rounded-full border px-4 py-1.5 text-[14px] font-bold ${active?.[0] === k ? "border-gray-900 bg-gray-900 text-white" : "border-gray-300 bg-white hover:border-gray-900"}`}>{k === "open" && <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-emerald-500" />}{label} · {n}</a> : null; })}
          <a href="#quotes" className="shrink-0 rounded-full border border-gray-300 bg-white px-4 py-1.5 text-[14px] font-bold hover:border-gray-900">📝 Free quotes</a>
        </nav>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0">
            {active && !shownList.length && <p className="rounded-2xl bg-white p-5 text-[16px] shadow-sm">No {cat.name.toLowerCase()} match “{active[1]}” right now. <a href={`/directory/${params.city}/${cat.slug}`} className="font-bold underline">See all {list.length}</a>.</p>}
            <div className="mb-3 flex items-baseline justify-between gap-3"><h2 className="pf-display text-[22px] font-black md:text-[26px]">{shownList.length} {active ? active[1].replace(/^[^A-Za-z]+/, "").toLowerCase() + " " : ""}{shownList.length === 1 ? cat.one : cat.name.toLowerCase()} in {cityName}</h2><span className="hidden text-[13px] text-gray-500 sm:block">Ranked by Express Score</span></div>
            <div className="grid gap-4">{collapseChains(shownList).map((b) => <BizCard key={b.id} b={b} acc={acc} tz={tz} compare />)}</div>
            <p className="mt-3 text-[13.5px] text-gray-500">Showing {shownList.length} of {list.length} {cat.name.toLowerCase()} in {cityName}. Tick “Compare” on two or three to see them side by side.</p>
            {fresh.length > 0 && (
              <section className="mt-8" data-fx="reveal">
                <h2 className="pf-display text-[24px] font-black">New in {cityName} this month</h2>
                <ul className="mt-3 grid gap-3 sm:grid-cols-2">{fresh.map((f) => <li key={f.slug}><a data-spot href={`/directory/listing/${f.slug}`} className="block rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5"><b className="block text-[15.5px] leading-snug">{f.name}</b><span className="text-[13px] text-gray-500">{catBySlug(f.category)?.name}</span></a></li>)}</ul>
              </section>
            )}
            <section className="mt-10">
              <h2 className="pf-display text-[24px] font-black md:text-[28px]">Questions people ask about {cat.name.toLowerCase()} in {cityName}</h2>
              <div className="mt-4 divide-y divide-gray-200 rounded-2xl bg-white px-5 shadow-sm ring-1 ring-black/5">
                {faqs.map(([q, a]) => <details key={q} className="group py-4"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[16px] font-bold">{q}<span className="text-[20px] transition group-open:rotate-45" style={{ color: acc }}>+</span></summary><p className="mt-2 text-[15px] text-gray-700">{a}</p></details>)}
              </div>
            </section>
            <div className="grid gap-x-5 md:grid-cols-2">
            {nearby.length > 1 && (
              <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5 mt-5"><h2 className="pf-display text-[19px] font-black">Other towns</h2>
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1.5 text-[14px]">{nearby.filter((c) => c.city_slug !== params.city).slice(0, 10).map((c) => <a key={c.city_slug} href={`/directory/${c.city_slug}/${cat.slug}`} className="font-semibold hover:underline">{c.city} ›</a>)}</div>
              </section>
            )}
            {others.length > 0 && (
              <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5 mt-5"><h2 className="pf-display text-[19px] font-black">Other categories in {cityName}</h2>
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1.5 text-[14px]">{others.slice(0, 12).map((c) => <a key={c.slug} href={`/directory/${params.city}/${c.slug}`} className="font-semibold hover:underline">{c.name} ›</a>)}</div>
              </section>
            )}
            </div>
          </div>
          <aside className="space-y-5">
            {mapSrc && (
              <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
                <iframe title={`Map of ${cityName}`} src={mapSrc} loading="lazy" className="h-[240px] w-full border-0" />
                <p className="p-3 text-[13.5px] text-gray-600">Around {cityName}. Open a business to see its exact place and directions.</p>
              </div>
            )}
            {rcPhase() === "open" && list.filter((b) => !b.parent_id).length >= RC_MIN_LISTED && (
              <a data-spot href={rcPath(params.city, cat.slug)} className="block rounded-2xl p-5 text-white shadow-sm" style={{ background: acc }}>
                <p className="pf-display text-[24px] font-black leading-tight"><Ic n="trophy" size={24} className="mr-2 -translate-y-0.5" />Readers&apos; Choice {RC_YEAR}</p>
                <p className="mt-1 text-[14.5px] opacity-95">Vote for your favourite {cat.one} in {cityName}.</p>
                <span className="mt-3 inline-block rounded-full bg-white px-5 py-2 text-[14px] font-black" style={{ color: acc }}>Cast your vote →</span>
              </a>
            )}
            <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
              <h2 className="pf-display text-[19px] font-black">At a glance</h2>
              <ul className="mt-2 space-y-1.5 text-[14.5px] text-gray-700">
                <li><b>{list.length}</b> {cat.name.toLowerCase()} listed in {cityName}</li>
                {openCount > 0 && <li><b className="text-emerald-700">{openCount}</b> open right now</li>}
                {list.filter((b) => b.claimed).length > 0 && <li><b>{list.filter((b) => b.claimed).length}</b> confirmed by their owner</li>}
                {rated.length > 0 && <li><b>{rated.length}</b> reviewed by readers</li>}
                <li>Free quotes from up to 3 of them</li>
              </ul>
              {list.length >= 5 && rated.length >= 3 && <a href={`/directory/best/${params.city}/${cat.slug}`} className="mt-3 inline-block text-[14px] font-bold underline">See the top {Math.min(10, list.length)} ›</a>}
            </div>
              <div id="quotes" className="scroll-mt-24 lg:sticky lg:top-4">
            <QuoteForm compact ink={ink} category={cat.slug} categoryName={cat.name} one={cat.one} city={cityName!} citySlug={params.city} siteName={site.name} acc={acc} />
              </div>
          </aside>
        </div>
        <aside className="mt-8 flex flex-col items-start justify-between gap-4 rounded-2xl p-6 text-white sm:flex-row sm:items-center" style={{ background: ink }}>
          <p><b className="pf-display block text-[24px]">Own {/^[aeiou]/i.test(cat.one) ? "an" : "a"} {cat.one} business in {cityName}?</b><span className="text-[15px] opacity-90">Add it free: get found by local customers, collect reviews and take part in Readers&apos; Choice.</span></p>
          <a href="/directory/join" className="pf-btn shrink-0 rounded-full bg-white px-6 py-3 text-[15px] font-black" style={{ color: acc }}>Add your business free →</a>
        </aside>
        <OsmCredit />
      </main>
      </div>
      <CompareTray acc={acc} ink={ink} what={cat.name.toLowerCase()} />
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
