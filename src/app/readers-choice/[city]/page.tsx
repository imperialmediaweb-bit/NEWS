import type { Metadata } from "next";
import { toTownOr404 } from "@/lib/town-fallback";
import { siteFromHeaders } from "@/lib/topic-page";
import { catBySlug } from "@/lib/directory-categories";
import { cityPhoto } from "@/lib/directory";
import { mockupOf } from "@/config/design-cfg";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";
import { Crumbs, PhotoHero } from "@/components/directory/parts";
import { races, rcPhase, rcDate, RC_YEAR, RC_CLOSES, RC_RESULTS, rcPath } from "@/lib/readers-choice";

/** Readers' Choice in one town: every field with a contest. */
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { city: string } }): Promise<Metadata> {
  const site = siteFromHeaders();
  const list = await races(site.slug, params.city);
  if (!list.length) return { robots: { index: false } };
  const town = list[0].city;
  return {
    title: `${town} Readers' Choice ${RC_YEAR}: Vote for the Best Local Businesses`,
    description: `Vote for the best local businesses in ${town}, ${site.state}: ${list.length} categories, one confirmed vote per person. Voting closes ${rcDate(RC_CLOSES)}.`,
    alternates: { canonical: `https://${site.domain}${rcPath(params.city)}` },
    // a list of ballots is too thin for Google until there are winners to show
    robots: rcPhase() === "results" ? undefined : { index: true, follow: true, googleBot: { index: false, follow: true } },
  };
}

export default async function RcCity({ params }: { params: { city: string } }) {
  const site = siteFromHeaders();
  const list = await races(site.slug, params.city);
  if (!list.length) return toTownOr404(site.slug, params.city);
  const town = list[0].city;
  const m = mockupOf(site.slug);
  const ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  const photo = await cityPhoto(site.slug, params.city, town, site.state).catch(() => null);
  const phase = rcPhase();
  return (
    <>
      <Header site={site} />
      <PhotoHero photo={photo?.url} ink={ink} acc={acc} kicker={`Readers' Choice ${RC_YEAR}`}
        crumbs={<Crumbs domain={site.domain} items={[["Readers' Choice", "/readers-choice"], [town, rcPath(params.city)]]} />}
        title={<>Best of {town} {RC_YEAR}</>}
        sub={<p>{phase === "results" ? `The winners, chosen by ${site.name} readers.` : `Vote for your favourite local businesses in ${town}. Voting closes ${rcDate(RC_CLOSES)}; winners are announced ${rcDate(RC_RESULTS)}.`}</p>} />
      <div className="bg-[#f6f5f1]">
        <main className="mx-auto max-w-[1000px] px-4 py-9">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((r) => {
              const cat = catBySlug(r.category);
              if (!cat) return null;
              return (
                <a key={r.category} href={rcPath(params.city, r.category)} className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5 transition hover:-translate-y-0.5">
                  <span className="text-[26px]">{cat.icon}</span>
                  <span className="min-w-0"><span className="block text-[16.5px] font-extrabold">Best {cat.name}</span><span className="block text-[13px] text-gray-500">{r.n} nominees</span></span>
                  <span className="ml-auto shrink-0 rounded-full px-3 py-1 text-[13px] font-black text-white" style={{ background: acc }}>{phase === "results" ? "Winner" : "Vote"}</span>
                </a>
              );
            })}
          </div>
          <p className="mt-8 text-[15px]"><a href="/readers-choice" className="font-bold underline">Other towns in {site.state} ›</a></p>
        </main>
      </div>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
