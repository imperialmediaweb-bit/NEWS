import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { toTownOr404 } from "@/lib/town-fallback";
import { siteFromHeaders } from "@/lib/topic-page";
import { catBySlug } from "@/lib/directory-categories";
import { categoryPhoto } from "@/lib/directory";
import { mockupOf } from "@/config/design-cfg";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";
import { Crumbs, PhotoHero } from "@/components/directory/parts";
import RcVote from "@/components/directory/RcVote";
import { nominees, results, rcPhase, rcDate, RC_YEAR, RC_CLOSES, RC_RESULTS, RC_MIN_LISTED, RC_MIN_VOTES, rcPath } from "@/lib/readers-choice";

/** One Readers' Choice race: the ballot while voting is open, the winner and finalists after. */
export const dynamic = "force-dynamic";

async function load(city: string, category: string) {
  const site = siteFromHeaders();
  const cat = catBySlug(category);
  if (!cat) return null;
  const list = await nominees(site.slug, city, category);
  if (list.length < RC_MIN_LISTED) return null;
  return { site, cat, list, town: list[0].city };
}

export async function generateMetadata({ params }: { params: { city: string; category: string } }): Promise<Metadata> {
  const d = await load(params.city, params.category);
  if (!d) return { robots: { index: false } };
  const phase = rcPhase();
  const name = d.cat.name;
  return {
    title: phase === "results" ? `Best ${name} in ${d.town}, ${d.site.stateAbbr}: Readers' Choice ${RC_YEAR} Winner` : `Vote: Best ${name} in ${d.town}, ${d.site.stateAbbr} | Readers' Choice ${RC_YEAR}`,
    description: phase === "results"
      ? `The ${d.site.name} Readers' Choice ${RC_YEAR} winner for ${name.toLowerCase()} in ${d.town}, chosen by confirmed reader votes.`
      : `Vote for your favourite ${d.cat.one} in ${d.town}, ${d.site.state}. Readers' Choice ${RC_YEAR} by ${d.site.name}: one confirmed vote per person, voting closes ${rcDate(RC_CLOSES)}.`,
    alternates: { canonical: `https://${d.site.domain}${rcPath(params.city, params.category)}` },
    // indexed with a winner. During voting a ballot of 5 or more stays open to the other engines and
    // AI assistants, but not to Google: thousands of short pages, close copies of the directory list
    robots: phase === "results" && results(d.list).winner ? undefined
      : phase === "open" && d.list.length >= 5 ? { index: true, follow: true, googleBot: { index: false, follow: true } }
      : { index: false, follow: true },
  };
}

export default async function RcRace({ params, searchParams }: { params: { city: string; category: string }; searchParams: { vote?: string; voted?: string } }) {
  const d = await load(params.city, params.category);
  if (!d) {
    // too few businesses for a contest: the business the voter came for, or the town
    if (!catBySlug(params.category)) notFound();
    const pick = searchParams.vote && /^[a-z0-9-]+$/.test(searchParams.vote) ? `/directory/listing/${searchParams.vote}` : undefined;
    return toTownOr404(siteFromHeaders().slug, params.city, pick);
  }
  const { site, cat, list, town } = d;
  const phase = rcPhase();
  const m = mockupOf(site.slug);
  const ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  const photo = await categoryPhoto(cat.slug).catch(() => null);
  const { winner, finalists } = results(list);
  const total = list.reduce((a, n) => a + n.votes, 0);
  return (
    <>
      <Header site={site} />
      <PhotoHero photo={photo?.url} ink={ink} acc={acc} kicker={`Readers' Choice ${RC_YEAR}`}
        crumbs={<Crumbs domain={site.domain} items={[["Readers' Choice", "/readers-choice"], [town, rcPath(params.city)], [cat.name, rcPath(params.city, cat.slug)]]} />}
        title={phase === "results" ? <>Best {cat.name.toLowerCase()} in {town}</> : <>Vote for the best {cat.name.toLowerCase()} in {town}</>}
        sub={<p>{phase === "open" ? `Pick your favourite. Voting closes ${rcDate(RC_CLOSES)}; winners are announced ${rcDate(RC_RESULTS)}.` : phase === "soon" ? "Voting opens soon." : phase === "counting" ? `Voting is closed. Winners are announced ${rcDate(RC_RESULTS)}.` : `Chosen by ${site.name} readers, one confirmed vote per person.`}</p>} />
      <div className="bg-[#f6f5f1]">
        <main className="mx-auto max-w-[860px] px-4 py-9">
          {searchParams.voted && <p className="mb-5 rounded-xl bg-green-50 p-4 text-[16px] font-bold text-green-800 ring-1 ring-green-200">Your vote is confirmed. Thank you! Share this page so friends can vote too.</p>}
          {phase === "results" ? (
            winner ? (
              <section className="rounded-3xl bg-white p-6 text-center shadow-sm ring-2 ring-amber-300">
                <p className="text-[13px] font-black uppercase tracking-widest text-amber-700">🏆 Readers&apos; Choice {RC_YEAR} winner</p>
                <h2 className="mt-2 text-[28px] font-black"><a href={`/directory/listing/${winner.slug}`} className="hover:underline">{winner.name}</a></h2>
                {finalists.length > 0 && <p className="mt-3 text-[15.5px] text-gray-700">Finalists: {finalists.map((f, i) => <span key={f.slug}>{i ? ", " : ""}<a href={`/directory/listing/${f.slug}`} className="font-bold underline">{f.name}</a></span>)}</p>}
                <p className="mt-3 text-[13px] text-gray-500">{total.toLocaleString("en-US")} confirmed votes in this category.</p>
              </section>
            ) : <p className="rounded-2xl bg-white p-5 text-[16px] shadow-sm ring-1 ring-black/5">Not enough votes in this category for a winner this year (a winner needs at least {RC_MIN_VOTES} confirmed votes).</p>
          ) : (
            <RcVote nominees={list.map((n) => ({ name: n.name, slug: n.slug, address: n.address }))} city={params.city} category={cat.slug} acc={acc} preselect={searchParams.vote} open={phase === "open"} />
          )}
          <section className="mt-8 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
            <h2 className="text-[19px] font-black">How Readers&apos; Choice works</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px] text-gray-700">
              <li>Every {cat.one} listed in {town} on {site.name} can be voted for. Not listed? <a href="/directory/join" className="font-bold underline">Add your business free</a>.</li>
              <li>One vote per person in each category, confirmed by email. Votes cannot be bought, and paid listings get no extra votes.</li>
              <li>The business with the most confirmed votes wins, with at least {RC_MIN_VOTES}. The next two are finalists.</li>
              <li>Voting closes {rcDate(RC_CLOSES)}. Winners are announced {rcDate(RC_RESULTS)}.</li>
            </ul>
            <p className="mt-3 text-[14.5px]"><b>Own one of these businesses?</b> Ask your customers to vote: share this page, or your own vote link from your <a href="/directory/owner" className="font-bold underline">owner account</a>.</p>
          </section>
          <p className="mt-6 flex flex-wrap gap-4 text-[15px] font-bold">
            <a href={rcPath(params.city)} className="underline">More categories in {town} ›</a>
            <a href={`/directory/${params.city}/${cat.slug}`} className="underline">{cat.name} in {town}: phone and hours ›</a>
          </p>
        </main>
      </div>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
