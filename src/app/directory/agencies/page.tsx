import SubscribeStrip from "@/components/SubscribeStrip";
import type { Metadata } from "next";
import { sites } from "@/config/sites";
import { mockupOf } from "@/config/design-cfg";
import { siteFromHeaders } from "@/lib/topic-page";
import { siteOfState, townStates } from "@/lib/extra-towns";
import { PRODUCTS } from "@/lib/paid";
import { packOf, SPOT_PACKS } from "@/lib/spotlight-packs";
import { streetBg } from "@/components/directory/Shopfront";
import DirectoryNav from "@/components/directory/DirectoryNav";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";
import { BuyPack, StartClient } from "@/components/directory/AgencyPack";

/** Business Spotlight in packs of 5 or 10. ?k= is the buyer's private page: places left, clients added. */
export const dynamic = "force-dynamic";
export async function generateMetadata({ searchParams }: { searchParams: { k?: string } }): Promise<Metadata> {
  const site = siteFromHeaders();
  return { title: `Business Spotlight for Agencies | ${site.name}`, description: `Put 5 or 10 clients first in their town in the ${site.name} business directory, with a profile article each.`, alternates: { canonical: `https://${site.domain}/directory/agencies` }, ...(searchParams.k ? { robots: { index: false, follow: false }, referrer: "no-referrer" as const } : {}) };
}

export default async function Agencies({ searchParams }: { searchParams: { k?: string } }) {
  const site = siteFromHeaders(), m = mockupOf(site.slug), ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  const k = String(searchParams.k || ""), pack = k ? await packOf(k) : null;
  const one = `$${PRODUCTS.spotlight.cents / 100}`;
  const day = (d: Date) => new Date(d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  const h1 = !k ? "Put your clients first in their town" : !pack ? "This link doesn't work" : !pack.paid ? "We are confirming your payment" : pack.expired ? "This pack has expired" : pack.left ? `You have ${pack.left} ${pack.left === 1 ? "place" : "places"} left` : "All your places are used";
  const sub = !k ? "Business Spotlight for 5 or 10 clients, at a lower price each." : !pack ? "Check that you copied all of it from our email, or reply to that email." : !pack.paid ? "This takes a minute. Refresh the page. We also email you this link." : `${pack.used.length} of ${pack.total} used. Valid until ${day(pack.until)}.`;
  return (
    <>
      <DirectoryNav site={site} />
      <section className="text-white" style={{ background: streetBg(site.slug, ink) }}>
        <div className="mx-auto max-w-[760px] px-4 pb-16 pt-10 md:pt-12">
          <h1 className="pf-display text-[34px] font-black leading-tight md:text-[46px]">{h1}</h1>
          <p className="mt-3 max-w-[600px] text-[17px] text-white/90">{sub}</p>
        </div>
      </section>
      <div className="bg-[#f6f5f1] pb-16">
        <main className="mx-auto -mt-8 max-w-[760px] px-4">
          <div className="rounded-2xl bg-white p-5 ring-1 ring-black/10 md:p-8">
            {k && pack ? (
              <>
                {pack.paid && !pack.expired && pack.left > 0 && <StartClient token={k} start={site.stateAbbr} acc={acc} states={townStates().map((s) => ({ ...s, domain: siteOfState(s.st)!.domain }))} />}
                {pack.used.length > 0 && (
                  <>
                    <h2 className="mt-8 text-[22px] font-black first:mt-0">Your clients</h2>
                    <ul className="mt-2 divide-y divide-gray-200 border-y border-gray-200">
                      {pack.used.map((u, i) => (
                        <li key={i} className="py-3 text-[17px]">{u.slug ? <a href={`https://${sites[u.site_slug]?.domain}/directory/listing/${u.slug}`} className="font-bold underline underline-offset-4">{u.business}</a> : <b>{u.business}</b>}<span className="block text-[15px] text-gray-700">{u.city}, {sites[u.site_slug]?.stateAbbr}</span></li>
                      ))}
                    </ul>
                  </>
                )}
                {(pack.expired || (pack.paid && !pack.left)) && <a href="/directory/agencies" className="mt-6 block rounded-xl px-6 py-4 text-center text-[19px] font-black text-white" style={{ background: acc }}>Get more places</a>}
              </>
            ) : k ? <a href="/directory/agencies" className="block rounded-xl px-6 py-4 text-center text-[19px] font-black text-white" style={{ background: acc }}>See the packs</a> : (
              <>
                <h2 className="text-[22px] font-black">What each client gets</h2>
                <ul className="mt-3 space-y-2 text-[17px]">
                  {["First in their town's list for 12 months, ahead of free listings", `A profile article on their state's newspaper, labelled as sponsored`, "Photo, website link and a Featured badge"].map((x) => <li key={x} className="flex gap-2.5"><span aria-hidden className="font-black" style={{ color: acc }}>✓</span>{x}</li>)}
                </ul>
                <p className="mb-7 mt-4 text-[16px] text-gray-700">One Spotlight alone is {one}. A simple page stays free for every real business.</p>
                <BuyPack packs={SPOT_PACKS.map((p) => ({ ...p }))} acc={acc} ink={ink} />
              </>
            )}
          </div>
          {!k && <SubscribeStrip kind="news" accent={acc} />}
        </main>
      </div>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
