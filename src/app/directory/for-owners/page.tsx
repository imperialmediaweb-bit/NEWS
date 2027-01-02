import { streetBg } from "@/components/directory/Shopfront";
import DirectoryNav from "@/components/directory/DirectoryNav";
import GuideTestimonials from "@/components/GuideTestimonials";
import type { Metadata } from "next";
import ProfileFx from "@/components/directory/ProfileFx";
import { siteFromHeaders } from "@/lib/topic-page";
import { mockupOf } from "@/config/design-cfg";
import { catalog, priceLabel, usd, yearLabel, FREE_ITEMS } from "@/lib/catalog";
import AiReadyStrip from "@/components/AiReadyStrip";
import { mockupOf as aiMock } from "@/config/design-cfg";
import Footer from "@/components/Footer";
import OwnerIdeas from "@/components/directory/OwnerIdeas";
import { generateContent } from "@/data/generate-content";

/** Everything a business owner can get, free and paid, on one page (built from the shared catalog). */
export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const site = siteFromHeaders();
  return {
    title: `For business owners: free listing, Spotlight, AI assistant and articles | ${site.name}`,
    description: `Everything ${site.state} businesses can get in the ${site.name} Business Guide: a free listing and marketing kit, Business Spotlight, an AI assistant with online booking, and articles in the paper.`,
    alternates: { canonical: `https://${site.domain}/directory/for-owners` },
  };
}

export default async function ForOwners() {
  const site = siteFromHeaders();
  const m = mockupOf(site.slug);
  const acc = m?.acc || "#b91c1c", ink = m?.ink || "#14213d";
  const all = catalog(site.name);
  const content = generateContent(site);
  const Card = ({ id }: { id: string }) => {
    const o = all.find((x) => x.id === id)!;
    return (
      <div data-spot className={`flex flex-col rounded-3xl bg-white p-6 shadow-sm ${o.featured ? "ring-2" : "ring-1 ring-black/5"}`} style={o.featured ? ({ ["--tw-ring-color" as string]: acc } as React.CSSProperties) : undefined}>
        {o.featured && <span className="mb-2 w-fit rounded-full px-3 py-0.5 text-[12px] font-black text-white" style={{ background: acc }}>Most chosen</span>}
        <b className="pf-display text-[21px] leading-tight">{o.name}</b>
        <p className="pf-display mt-1 text-[28px] font-black" style={{ color: acc }}>{priceLabel(o)}{o.save ? <span className="ml-2 align-middle font-sans text-[13px] font-bold text-emerald-700">save {usd(o.save)}</span> : null}</p>
        {o.per === "month" && <p className="text-[17px] font-bold">or {yearLabel(o)}, one payment</p>}
        <p className="mt-2 flex-1 text-[14.5px] text-gray-700">{o.blurb}</p>
        <a href={o.href} className="pf-btn mt-4 inline-block w-fit rounded-full px-5 py-2.5 text-[14px] font-black text-white" style={{ background: o.featured ? acc : ink }}>{o.per === "once" ? "Order" : "Get it"} ›</a>
      </div>
    );
  };
  const H2 = ({ children }: { children: React.ReactNode }) => <h2 className="pf-display mt-14 flex items-center gap-3 text-[28px] font-black md:text-[32px]" style={{ color: ink }}><span className="h-8 w-1.5 rounded-full" style={{ background: acc }} />{children}</h2>;
  return (
    <div className="min-h-screen bg-[#f6f5f2]">
      <DirectoryNav site={site} />
      <AiReadyStrip acc={aiMock(site.slug)?.acc || "#b91c1c"} ink={aiMock(site.slug)?.ink || "#14213d"} siteName={site.name} />
      <ProfileFx />
      <section className="text-white" style={{ background: streetBg(site.slug, ink) }}>
        <div className="mx-auto max-w-[1100px] px-4 py-14 md:py-16">
          <p className="text-[13px] font-black uppercase tracking-[.2em] opacity-80">{site.name} Business Guide</p>
          <h1 className="pf-display mt-2 text-[38px] font-black leading-tight md:text-[50px]">More customers for your {site.state} business</h1>
          <p className="mt-3 max-w-[720px] text-[17px] opacity-90">Start free. Add what helps you most, when you want it. No contracts: monthly plans cancel anytime.</p>
          <div className="mt-6 flex flex-wrap items-center gap-3"><a href="/directory/join#free" className="inline-block rounded-full bg-white px-6 py-3 text-[15px] font-black" style={{ color: ink }}>Add my business free ›</a><a href="/directory/how-to-get-listed" className="inline-block text-[15px] font-bold underline">How it works</a></div>
          <div className="mt-7 flex flex-wrap gap-2.5">{["✓ No contracts", "✓ Cancel monthly plans anytime", "🤖 Read by ChatGPT & Google"].map((t) => <span key={t} className="rounded-full bg-white/10 px-3.5 py-1.5 text-[13.5px] font-bold ring-1 ring-white/20">{t}</span>)}</div>
        </div>
      </section>
      <main className="mx-auto max-w-[1100px] px-4 pb-14">
        <div className="relative mt-10 overflow-hidden rounded-[28px] bg-white p-6 shadow-[0_20px_60px_-30px_rgba(0,0,0,.3)] ring-1 ring-black/5 md:p-9">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[12.5px] font-black uppercase tracking-[.2em]" style={{ color: acc }}>Start here</p>
              <h2 className="pf-display mt-1 text-[30px] font-black leading-tight md:text-[38px]" style={{ color: ink }}>Free for every business</h2>
            </div>
            <p className="pf-display text-[44px] font-black leading-none md:text-[56px]" style={{ color: acc }}>$0<span className="ml-2 font-sans text-[15px] font-bold text-gray-500">forever</span></p>
          </div>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{FREE_ITEMS.map((x, i) => (
            <li key={x} className="flex gap-3 rounded-2xl bg-[#f6f5f1] p-4 text-[14.5px] leading-relaxed text-gray-800">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[19px] text-white" style={{ background: i % 2 ? ink : acc }}>{["📍", "✉️", "🤖", "🎁", "📰", "🏆", "🏷️"][i] || "✓"}</span>
              <span>{x}</span>
            </li>
          ))}</ul>
          <a href="/directory/join#free" className="pf-btn mt-6 inline-block rounded-full px-6 py-3 text-[15px] font-black text-white" style={{ background: acc }}>Add my business free ›</a>
        </div>
        <H2>Get found first</H2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">{["spotlight", "spotlight_home", "spotlight_bundle"].map((id) => <Card key={id} id={id} />)}</div>
        <div id="plans" className="scroll-mt-24"><H2>Plans, by the month or the year</H2></div>
        <p className="mt-3 text-[18px] font-bold">Pay 9 months and get 12.</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">{["pro_ai", "pro", "ai", "site", "premium"].map((id) => <Card key={id} id={id} />)}</div>
        <H2>In the news</H2>
        <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-4">{["interview", "sponsored", "press", "opening"].map((id) => <Card key={id} id={id} />)}</div>
        <H2>Extras</H2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">{["deal", "photos"].map((id) => <Card key={id} id={id} />)}</div>
        <div className="mt-12"><OwnerIdeas acc={acc} /></div>
        <p className="mt-12 text-[14.5px] text-gray-600">Already listed? Everything above is also in your <a href="/directory/owner" className="font-bold underline">owner account</a>. Questions? Reply to any email from us.</p>
        <div className="mx-auto max-w-5xl px-4"><GuideTestimonials siteSlug={site.slug} /><p className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[15px]"><a href="/get-recommended-by-chatgpt" className="underline">How to get found on ChatGPT ›</a><a href="/compare/business-listing-cost" className="underline">Free listing vs Yelp: what it costs ›</a></p></div>
      </main>
      <Footer site={site} about={content.footerAbout} />
    </div>
  );
}
