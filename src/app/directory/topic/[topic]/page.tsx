import DirectoryNav from "@/components/directory/DirectoryNav";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import pool from "@/lib/db";
import ProfileFx from "@/components/directory/ProfileFx";
import { siteFromHeaders } from "@/lib/topic-page";
import { categoryCounts, dirSchema, collapseChains, type Business } from "@/lib/directory";
import { DIR_CATEGORIES } from "@/lib/directory-categories";
import { topicBySlug, topicCats, TOPICS } from "@/lib/directory-topics";
import { mockupOf } from "@/config/design-cfg";
import { TZ } from "@/config/timezones";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";
import { BizCard, Crumbs } from "@/components/directory/parts";

/**
 * A theme of the directory (Health & Medical, Home Services…) for the whole state: its
 * categories, the best-rated places, the ones that take online bookings, owner-confirmed
 * ones and the towns with the most of them. Built only from our listings.
 */
export const dynamic = "force-dynamic";

async function load(slug: string) {
  const site = siteFromHeaders();
  const t = topicBySlug(slug);
  if (!t) return null;
  await dirSchema();
  const cats = topicCats(t.group);
  const counts = await categoryCounts(site.slug);
  const total = cats.reduce((n, c) => n + (counts[c] || 0), 0);
  return { site, t, cats, counts, total };
}

export async function generateMetadata({ params }: { params: { topic: string } }): Promise<Metadata> {
  const d = await load(params.topic);
  if (!d) return { robots: { index: false } };
  return {
    title: `${d.t.title} in ${d.site.state}: ${d.total.toLocaleString("en-US")} local ${d.t.who}`,
    description: `Find ${d.t.who} across ${d.site.state}: ${d.t.blurb.toLowerCase()}. Hours, phone numbers, reader reviews and online booking, in the ${d.site.name} Business Guide.`,
    alternates: { canonical: `https://${d.site.domain}/directory/topic/${d.t.slug}` },
    robots: d.total >= 10 ? undefined : { index: false, follow: true },
  };
}

export default async function TopicPage({ params }: { params: { topic: string } }) {
  const d = await load(params.topic);
  if (!d) notFound();
  const { site, t, cats, counts, total } = d;
  const m = mockupOf(site.slug);
  const acc = m?.acc || "#b91c1c", ink = m?.ink || "#14213d";
  const tz = TZ[site.state] || "America/New_York";
  const content = generateContent(site);
  const q = (where: string, order: string, limit: number) => pool.query(`SELECT * FROM businesses WHERE site_slug = $1 AND status = 'active' AND category = ANY($2::text[]) AND ${where} ORDER BY ${order} LIMIT ${limit}`, [site.slug, cats]).then((r) => r.rows as Business[]).catch(() => [] as Business[]);
  const [booking, best, owners, towns] = await Promise.all([
    q(`ai_status = 'active' AND hours IS NOT NULL`, "rating_count DESC", 6).catch(() => [] as Business[]),
    q(`rating_count >= 2`, "(rating_sum::float / rating_count) DESC, rating_count DESC", 9),
    q(`claimed`, "updated_at DESC", 6),
    pool.query(`SELECT city_slug, MIN(city) city, COUNT(*)::int n FROM businesses WHERE site_slug = $1 AND status = 'active' AND category = ANY($2::text[]) GROUP BY city_slug ORDER BY n DESC LIMIT 24`, [site.slug, cats]).then((r) => r.rows as Array<{ city_slug: string; city: string; n: number }>).catch(() => []),
  ]);
  const catList = DIR_CATEGORIES.filter((c) => cats.includes(c.slug) && (counts[c.slug] || 0) > 0).sort((a, b) => (counts[b.slug] || 0) - (counts[a.slug] || 0));
  const faqs = [
    { q: `How many ${t.title.toLowerCase()} businesses are listed in ${site.state}?`, a: `${total.toLocaleString("en-US")} ${t.who} across ${towns.length >= 24 ? "dozens of" : towns.length} ${site.state} towns, in ${catList.length} categories. The busiest are ${catList.slice(0, 3).map((c) => `${c.name.toLowerCase()} (${(counts[c.slug] || 0).toLocaleString("en-US")})`).join(", ")}.` },
    { q: "Can I book an appointment online?", a: booking.length ? `Yes, ${booking.length === 6 ? "several" : booking.length} of them take appointment requests here: pick a time inside their opening hours and they confirm by email.` : `Not yet in this section. Businesses can switch on online booking from their owner account.` },
    { q: "How are businesses ranked?", a: "Nobody can pay for a better rating. Lists are ordered by verified reader reviews and the Express Score, which counts reviews, a complete profile and owner verification." },
  ];
  const ld = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) };
  const H2 = ({ children }: { children: React.ReactNode }) => <h2 className="pf-display text-[26px] font-black" style={{ color: ink }}>{children}</h2>;
  return (
    <div className="min-h-screen bg-[#f6f5f2]">
      <Header site={site} />
      <DirectoryNav site={site} />
      <ProfileFx />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <section className="text-white" style={{ background: `linear-gradient(120deg, ${ink}, ${ink}ee 60%, ${acc})` }}>
        <div className="mx-auto max-w-[1200px] px-4 py-12">
          <Crumbs domain={site.domain} items={[["Directory", "/directory"], [t.title, `/directory/topic/${t.slug}`]]} />
          <p className="mt-3 text-[13px] font-black uppercase tracking-[.2em] opacity-80">{site.name} Business Guide</p>
          <h1 className="pf-display mt-2 text-[38px] font-black leading-tight md:text-[52px]">{t.title} in {site.state}</h1>
          <p className="mt-3 max-w-[720px] text-[17px] opacity-90">{total.toLocaleString("en-US")} local {t.who}. {t.blurb}, with hours, phone numbers and reviews from readers.</p>
          <form action="/directory" className="mt-6 flex max-w-[640px] gap-2">
            <input name="q" placeholder={`Search ${t.title.toLowerCase()}…`} className="min-w-0 flex-1 rounded-full px-5 py-3 text-[16px] text-gray-900" aria-label="Search" />
            <button className="rounded-full px-6 py-3 text-[15px] font-black" style={{ background: "#fff", color: ink }}>Search</button>
          </form>
        </div>
      </section>
      <main className="mx-auto max-w-[1200px] px-4 py-10">
        <section data-fx="reveal"><H2>Categories</H2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {catList.map((c) => <a key={c.slug} data-spot href={`/directory/category/${c.slug}`} className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5"><span className="text-[26px]">{c.icon}</span><span><b className="block text-[15px] leading-tight">{c.name}</b><span className="text-[12.5px] text-gray-500">{(counts[c.slug] || 0).toLocaleString("en-US")} listed</span></span></a>)}
          </div>
        </section>
        {booking.length > 0 && (
          <section className="mt-12" data-fx="reveal"><H2>📅 Book online</H2><p className="mt-1 text-[15px] text-gray-600">Pick a time; they confirm by email.</p>
            <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">{booking.map((b) => <BizCard key={b.id} b={b} acc={acc} showCity tz={tz} />)}</div>
          </section>
        )}
        {best.length > 0 && (
          <section className="mt-12" data-fx="reveal"><H2>Top rated by readers</H2>
            <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">{collapseChains(best).map((b) => <BizCard key={b.id} b={b} acc={acc} showCity tz={tz} />)}</div>
          </section>
        )}
        {owners.length > 0 && (
          <section className="mt-12" data-fx="reveal"><H2>Owner confirmed</H2>
            <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">{owners.map((b) => <BizCard key={b.id} b={b} acc={acc} showCity tz={tz} />)}</div>
          </section>
        )}
        {towns.length > 0 && (
          <section className="mt-12" data-fx="reveal"><H2>{t.title} by town</H2>
            <div className="mt-4 flex flex-wrap gap-2">{towns.map((c) => <a key={c.city_slug} href={`/directory/${c.city_slug}`} className="rounded-full bg-white px-4 py-2 text-[14.5px] font-bold shadow-sm ring-1 ring-black/5 hover:underline">{c.city} <span className="font-normal text-gray-500">{c.n}</span></a>)}</div>
          </section>
        )}
        <section className="mt-12 rounded-2xl p-6 text-white md:p-8" style={{ background: ink }} data-fx="reveal">
          <p className="pf-display text-[26px] font-black">Run a {t.title.toLowerCase()} business in {site.state}?</p>
          <p className="mt-2 max-w-[700px] text-[16px] opacity-90">Your listing is free. Add the AI Assistant and customers can ask questions and book appointments 24/7, on your listing and on your own website.</p>
          <div className="mt-4 flex flex-wrap gap-3"><a href="/directory/join" className="rounded-full bg-white px-5 py-2.5 text-[15px] font-black" style={{ color: ink }}>Add my business free</a><a href="/directory/owner" className="rounded-full border border-white/60 px-5 py-2.5 text-[15px] font-black">Owner account</a></div>
        </section>
        <section className="mt-12" data-fx="reveal"><H2>Questions</H2>
          <div className="mt-4 space-y-3">{faqs.map((f) => <details key={f.q} className="rounded-xl bg-white p-4 shadow-sm"><summary className="cursor-pointer text-[16px] font-bold">{f.q}</summary><p className="mt-2 text-[15px] text-gray-700">{f.a}</p></details>)}</div>
        </section>
        <nav className="mt-12 text-[14.5px]"><b>Other themes:</b> {TOPICS.filter((x) => x.slug !== t.slug).map((x, i) => <span key={x.slug}>{i ? " · " : " "}<a href={`/directory/topic/${x.slug}`} className="underline">{x.title}</a></span>)}</nav>
      </main>
      <Footer site={site} about={content.footerAbout} />
    </div>
  );
}
