import type { Metadata } from "next";
import { siteFromHeaders } from "@/lib/topic-page";
import { mockupOf } from "@/config/design-cfg";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";
import { Crumbs, PhotoHero } from "@/components/directory/parts";
import pool from "@/lib/db";
import { rcSchema, rcPhase, rcDate, RC_YEAR, RC_CLOSES, RC_RESULTS, RC_MIN_LISTED, RC_MIN_VOTES, rcPath } from "@/lib/readers-choice";

/** Readers' Choice for the whole state: how it works and every town with a contest. */
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const site = siteFromHeaders();
  return {
    title: `${site.state} Readers' Choice ${RC_YEAR}: Vote for the Best Local Businesses | ${site.name}`,
    description: `${site.name} Readers' Choice ${RC_YEAR}: vote for the best restaurants, contractors, salons, doctors and more in your ${site.state} town. One confirmed vote per person; voting closes ${rcDate(RC_CLOSES)}.`,
    alternates: { canonical: `https://${site.domain}/readers-choice` },
  };
}

export default async function RcHub() {
  const site = siteFromHeaders();
  await rcSchema();
  const { rows: towns } = await pool.query<{ city_slug: string; city: string; races: number; votes: number }>(
    `SELECT t.city_slug, t.city, COUNT(*)::int races, COALESCE(SUM(t.v), 0)::int votes FROM (
       SELECT b.city_slug, MIN(b.city) city, b.category,
              (SELECT COUNT(*) FROM rc_votes v WHERE v.year = $2 AND v.verified AND v.site_slug = $1 AND v.city_slug = b.city_slug AND v.category = b.category) v
         FROM businesses b WHERE b.site_slug = $1 AND b.status = 'active'
        GROUP BY b.city_slug, b.category HAVING COUNT(*) >= ${RC_MIN_LISTED}) t
     GROUP BY t.city_slug, t.city HAVING COUNT(*) >= 3 ORDER BY votes DESC, races DESC LIMIT 120`, [site.slug, RC_YEAR]).catch(() => ({ rows: [] as { city_slug: string; city: string; races: number; votes: number }[] }));
  const m = mockupOf(site.slug);
  const ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  const phase = rcPhase();
  const faq = [
    [`What is the ${site.name} Readers' Choice?`, `An annual contest where ${site.state} readers vote for their favourite local businesses in each town and field: restaurants, contractors, salons, doctors and more.`],
    ["How do I vote?", `Open your town, pick a category, choose a business and give your email. We send a link; your vote counts once you click it. One vote per person in each category.`],
    ["When are the winners announced?", `Voting closes ${rcDate(RC_CLOSES)}. Winners are announced ${rcDate(RC_RESULTS)}. A winner needs at least ${RC_MIN_VOTES} confirmed votes.`],
    ["Can a business pay to win?", "No. Votes cannot be bought, and paid listings get no extra votes. Businesses can ask their customers to vote."],
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }) }} />
      <Header site={site} />
      <PhotoHero ink={ink} acc={acc} kicker={`${site.name}`}
        crumbs={<Crumbs domain={site.domain} items={[["Readers' Choice", "/readers-choice"]]} />}
        title={<>{site.state} Readers&apos; Choice {RC_YEAR}</>}
        sub={<p>{phase === "results" ? "The winners are in, chosen by our readers." : `Vote for the best local businesses in your town. Voting closes ${rcDate(RC_CLOSES)}.`}</p>} />
      <div className="bg-[#f6f5f1]">
        <main className="mx-auto max-w-[1000px] px-4 py-9">
          <h2 className="text-[22px] font-black">Choose your town</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {towns.map((t) => (
              <a key={t.city_slug} href={rcPath(t.city_slug)} className="rounded-full border border-gray-300 bg-white px-4 py-2 text-[15px] font-bold hover:border-gray-900">{t.city} <span className="text-gray-500">· {t.races} categories</span></a>
            ))}
          </div>
          <section className="mt-10 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
            <h2 className="text-[20px] font-black">Questions</h2>
            <div className="mt-2 divide-y">
              {faq.map(([q, a]) => <div key={q} className="py-3"><p className="text-[16px] font-bold">{q}</p><p className="mt-1 text-[15px] text-gray-700">{a}</p></div>)}
            </div>
          </section>
          <aside className="mt-8 flex flex-col items-start justify-between gap-3 p-5 text-white sm:flex-row sm:items-center" style={{ background: ink }}>
            <p className="text-[16px]"><b>Own a local business?</b> Make sure you&apos;re listed so readers can vote for you. It&apos;s free.</p>
            <a href="/directory/join" className="shrink-0 px-5 py-2.5 font-black" style={{ background: acc }}>Add my business ›</a>
          </aside>
        </main>
      </div>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
