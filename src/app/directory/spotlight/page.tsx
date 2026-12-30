import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { siteFromHeaders } from "@/lib/topic-page";
import { offerData } from "@/lib/spotlight-offer";
import DirectoryNav from "@/components/directory/DirectoryNav";
import SpotlightOffer from "@/components/directory/SpotlightOffer";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";

/** One business's own Spotlight offer, by signed link (src/lib/spotlight-offer.ts). Private: never in search. */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Business Spotlight for your page", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function SpotlightPage({ searchParams }: { searchParams: { k?: string; cancelled?: string } }) {
  const site = siteFromHeaders(), k = String(searchParams.k || "");
  if (!k) redirect("/directory/join");
  const d = await offerData(site, k);
  return (
    <>
      <DirectoryNav site={site} />
      <main className="mx-auto max-w-[980px] px-5 py-10">
        {searchParams.cancelled && <p className="mb-6 rounded-lg bg-amber-50 p-4 text-[17px] font-semibold text-amber-900">Nothing was charged. Your article is saved here.</p>}
        {!d ? <><h1 className="pf-display text-[32px] font-black">This link doesn&apos;t work any more</h1><p className="mt-3 text-[17px]">Open your page from <a href="/directory/owner" className="font-bold underline">your account</a> and try again.</p></>
          : d.already ? <><h1 className="pf-display text-[32px] font-black">{d.name} already has Spotlight</h1><p className="mt-3 text-[17px]">There is nothing to pay. <a href="/directory/owner" className="font-bold underline">Open your account</a></p></>
          : <SpotlightOffer k={k} data={d} start={!!searchParams.cancelled} />}
      </main>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
