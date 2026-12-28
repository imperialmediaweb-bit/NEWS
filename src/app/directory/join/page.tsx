import SubscribeStrip from "@/components/SubscribeStrip";
import { redirect } from "next/navigation";
import { packOf } from "@/lib/spotlight-packs";
import { townStates } from "@/lib/extra-towns";
import { streetBg } from "@/components/directory/Shopfront";
import DirectoryNav from "@/components/directory/DirectoryNav";
import GuideTestimonials from "@/components/GuideTestimonials";
import type { Metadata } from "next";
import { siteFromHeaders } from "@/lib/topic-page";
import { citiesOf } from "@/lib/local-data";
import { PRODUCTS } from "@/lib/paid";
import { getBusiness } from "@/lib/directory";
import AiReadyStrip from "@/components/AiReadyStrip";
import { mockupOf as aiMock } from "@/config/design-cfg";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";
import JoinForm from "@/components/directory/JoinForm";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const site = siteFromHeaders();
  return { title: `Add or Claim Your Business on ${site.name}`, description: `Free listing in the ${site.state} business directory, or Business Spotlight: top of the list for 12 months plus a profile article.`, alternates: { canonical: `https://${site.domain}/directory/join` } };
}

export default async function JoinDirectory({ searchParams }: { searchParams: { paid?: string; cancelled?: string; b?: string; name?: string; website?: string; city?: string; pack?: string } }) {
  const site = siteFromHeaders();
  const found = searchParams.pack ? await packOf(String(searchParams.pack)) : null;
  const pack = found?.paid && !found.expired && found.left > 0 ? { token: String(searchParams.pack), left: found.left, back: `/directory/agencies?k=${searchParams.pack}` } : null;
  if (searchParams.pack && !pack) redirect(`/directory/agencies?k=${encodeURIComponent(String(searchParams.pack))}`);
  const b = searchParams.b && !searchParams.paid ? await getBusiness(site.slug, searchParams.b) : null;
  const initial = b ? { slug: b.slug, name: b.name, category: b.category, city: b.city, address: b.address || "", zip: b.zip || "", phone: b.phone || "", website: b.website || "", hours: b.hours || "", description: b.description || "", facebook: b.facebook || "", instagram: b.instagram || "" } : null;
  // pre-filled new listing (link from a customer email: name, website, city)
  const pre = !b && searchParams.name ? { slug: "", name: String(searchParams.name).slice(0, 120), category: "", city: String(searchParams.city || "").slice(0, 80), address: "", zip: "", phone: "", website: String(searchParams.website || "").slice(0, 200), hours: "", description: "", facebook: "", instagram: "" } : null;
  const usd = (c: number) => `$${(c / 100).toFixed(0)}`;
  return (
    <>
      <DirectoryNav site={site} />
      <section className="relative overflow-hidden text-white" style={{ background: streetBg(site.slug, aiMock(site.slug)?.ink || "#14213d") }}>
        <div className="relative mx-auto max-w-[1000px] px-4 pb-24 pt-12 md:pt-16">
          {pack ? <h1 className="pf-display text-[34px] font-black leading-tight md:text-[46px]">Add your client</h1> : <>
          <p className="text-[12.5px] font-black uppercase tracking-[.22em] text-white/70">{site.name} · Business directory</p>
          <h1 className="pf-display mt-3 text-[36px] font-black leading-[1.03] md:text-[56px]">{b ? <>Claim {b.name}</> : <>Put your business on {site.name}</>}</h1>
          <p className="mt-4 max-w-[680px] text-[17px] leading-relaxed text-white/85">Get found by {site.state} readers, Google and AI assistants looking for local services. A free listing takes two minutes. <b className="text-white">Business Spotlight</b> puts you at the top of your town&apos;s list for 12 months and publishes a profile article, for a single payment.</p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            {["✓ Free forever", "⏱ 2 minutes", "📞 Phone, hours, photos", "⭐ Reviews & quotes", "🤖 Read by ChatGPT"].map((t) => <span key={t} className="rounded-full bg-white/10 px-3.5 py-1.5 text-[13.5px] font-bold ring-1 ring-white/20">{t}</span>)}
          </div>
          </>}
        </div>
      </section>
      <div className="bg-[#f6f5f1] pb-14">
        <main className="relative mx-auto -mt-16 max-w-[1000px] px-4">
          {searchParams.paid && <div className="rounded-3xl bg-white p-6 shadow-xl ring-1 ring-black/5 md:p-8"><p className="text-[40px]">🎉</p><h2 className="pf-display mt-1 text-[28px] font-black">Thank you! Your payment went through.</h2><p className="mt-2 text-[16.5px] text-gray-700">Your listing is upgraded now, and your Spotlight article goes live within 24 hours. We&apos;ll email you the link.</p></div>}
          {searchParams.cancelled && <p className="mb-4 rounded-2xl bg-amber-50 p-4 font-semibold text-amber-800 shadow ring-1 ring-amber-200">Payment cancelled. Nothing was charged.</p>}
          {!searchParams.paid && (
            <div className="rounded-3xl bg-white p-5 shadow-[0_30px_80px_-30px_rgba(0,0,0,.35)] ring-1 ring-black/5 md:p-9">
              <JoinForm pack={pack} st={site.stateAbbr} states={townStates()} siteName={site.name} state={site.state} cities={citiesOf(site.state).map(([n]) => n)} initial={initial || (pre as typeof initial)} prices={{ spotlight: usd(PRODUCTS.spotlight.cents), home: usd(PRODUCTS.spotlight_home.cents), bundle: usd(PRODUCTS.spotlight_bundle.cents), save: usd(PRODUCTS.spotlight_home.cents + PRODUCTS.plaque_print.cents + PRODUCTS.deal.cents - PRODUCTS.spotlight_bundle.cents) }} />
            </div>
          )}
          {!pack && (
            <aside className="mt-8 rounded-3xl bg-white p-6 ring-1 ring-black/5 md:p-8">
              <h2 className="pf-display text-[24px] font-black">Have news to share? Publish it on {site.name}</h2>
              <p className="mt-2 max-w-[720px] text-[16px] text-gray-700">An opening, an award, a new service: a press release or an advertorial about your business is {usd(PRODUCTS.press_release.cents)}, permanent, with a link to your website.</p>
              <p className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-[16px] font-bold">
                <a href="/press-release" className="underline">Publish a press release</a>
                <a href="/sponsored-posts" className="underline">Publish an advertorial</a>
              </p>
            </aside>
          )}
          {!pack && <SubscribeStrip kind="owner" accent={aiMock(site.slug)?.acc || "#b91c1c"} />}
          <div className="mt-8"><AiReadyStrip acc={aiMock(site.slug)?.acc || "#b91c1c"} ink={aiMock(site.slug)?.ink || "#14213d"} siteName={site.name} /></div>
          <GuideTestimonials siteSlug={site.slug} />
        </main>
      </div>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
