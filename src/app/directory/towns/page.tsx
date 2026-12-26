import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { streetBg } from "@/components/directory/Shopfront";
import { siteFromHeaders } from "@/lib/topic-page";
import { getBusiness } from "@/lib/directory";
import { siteOfState } from "@/lib/extra-towns";
import { MAX_TOWNS, parseTown } from "@/lib/town-packs";
import { sites } from "@/config/sites";
import { mockupOf } from "@/config/design-cfg";
import DirectoryNav from "@/components/directory/DirectoryNav";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";
import TownsForm from "@/components/directory/TownsForm";

/** Order a business's page in more towns. The email can prefill the list: ?towns=Miami, FL|Orlando, FL */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Add more towns", robots: { index: false, follow: false } };

export default async function TownsPage({ searchParams }: { searchParams: { b?: string; towns?: string; paid?: string } }) {
  const site = siteFromHeaders();
  const b = searchParams.b ? await getBusiness(site.slug, String(searchParams.b)) : null;
  if (!b || b.status !== "active" || (b as { parent_id?: number | null }).parent_id) notFound();
  const m = mockupOf(site.slug);
  const ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  const start = Array.from(new Set(String(searchParams.towns || "").split("|").map((x) => parseTown(x, site.stateAbbr)).filter((t) => t && siteOfState(t.st)).map((t) => `${t!.town}, ${t!.st}`))).slice(0, MAX_TOWNS);
  const states = Object.values(sites).filter((s) => siteOfState(s.stateAbbr)?.slug === s.slug).map((s) => ({ st: s.stateAbbr, name: s.state })).sort((x, y) => x.name.localeCompare(y.name));
  return (
    <>
      <DirectoryNav site={site} />
      <section className="text-white" style={{ background: streetBg(site.slug, ink) }}>
        <div className="mx-auto max-w-[760px] px-4 pb-16 pt-10 md:pt-12">
          <h1 className="pf-display text-[34px] font-black leading-tight md:text-[46px]">{searchParams.paid === "1" ? "Thank you. We have your order." : `Which other towns does ${b.name} serve?`}</h1>
          <p className="mt-3 max-w-[600px] text-[17px] text-white/90">{searchParams.paid === "1"
            ? "We check every town by hand, then your pages go live and you get an email with the links. If we can't accept the order, you get all your money back."
            : `Your page in ${b.city} is free. Add a page in each of the other towns for 12 months.`}</p>
        </div>
      </section>
      <div className="bg-[#f6f5f1] pb-16">
        <main className="mx-auto -mt-8 max-w-[760px] px-4">
          <div className="rounded-2xl bg-white p-5 ring-1 ring-black/10 md:p-8">
            {searchParams.paid === "1"
              ? <a href={`/directory/listing/${b.slug}`} className="block rounded-xl px-6 py-4 text-center text-[17px] font-black text-white" style={{ background: ink }}>See my page in {b.city}</a>
              : <TownsForm slug={b.slug} st={site.stateAbbr} states={states} start={start} acc={acc} ink={ink} />}
          </div>
        </main>
      </div>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
