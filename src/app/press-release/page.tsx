import SubscribeStrip from "@/components/SubscribeStrip";
import PublishedWithUs from "@/components/PublishedWithUs";
import type { Metadata } from "next";
import { siteFromHeaders, slugOf } from "@/lib/topic-page";
import { citiesOf } from "@/lib/local-data";
import { PRODUCTS } from "@/lib/paid";
import Header from "@/components/Header";
import AiReadyStrip from "@/components/AiReadyStrip";
import { mockupOf as aiMock } from "@/config/design-cfg";
import Footer from "@/components/Footer";
import { RELEASE_PACKS } from "@/lib/agency-plans";
import PaidForm from "@/components/PaidForm";
import { IndustryLinks } from "@/lib/press-industry-page";
import { generateContent } from "@/data/generate-content";

/** Paid press release publishing: the release as submitted, labelled "Press release", reviewed before it goes live. */
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const site = siteFromHeaders();
  return {
    title: `${site.state} Press Release Distribution: Publish on ${site.name} ($${(PRODUCTS.press_release.cents / 100).toFixed(0)})`,
    description: `Publish your press release on ${site.name}, a ${site.state} news site: $${(PRODUCTS.press_release.cents / 100).toFixed(0)}, live within one business day, permanent, with your logo and website link. For ${site.state} companies, nonprofits and PR agencies.`,
    alternates: { canonical: `https://${site.domain}/press-release` },
  };
}

export default function PressReleasePage({ searchParams }: { searchParams: { paid?: string; cancelled?: string; pack?: string; packerror?: string } }) {
  const site = siteFromHeaders();
  const price = `$${(PRODUCTS.press_release.cents / 100).toFixed(0)}`;
  const faqs: Array<[string, string]> = [
    [`How much does it cost to publish a press release in ${site.state}?`, `${price} per release on ${site.name}. Releases about casinos and 18+ venues are $${(Number(process.env.PRICE_PREMIUM_CENTS || 9900) / 100).toFixed(0)}. There is no subscription.`],
    [`How fast is my press release published?`, `Within one business day after payment. Our editors check every release before it goes live; if we decline it, you get a full refund.`],
    [`Is the press release edited?`, `No. It is published as you wrote it and labelled "Press release", with a note that it was paid for. We only decline releases that break our rules.`],
    [`Does the press release link to my website?`, `Yes. The link is marked as sponsored, as U.S. FTC rules and search engines require for paid content.`],
    [`Can PR agencies send releases for clients?`, `Yes. Agencies can publish as many ${site.state} releases as they need; each is reviewed and billed separately.`],
    [`What is the cheapest way to get a press release into ${site.state} local news?`, `Publish it on ${site.name}, a ${site.state} statewide news site, for ${price}: one payment, no contract, permanent, with your link. Monthly agency plans bring it to about $15-$20 per release.`],
    [`Can I publish one press release in every U.S. state?`, `Yes. For $149 the same release goes on all 49 of our state news sites, each a separate permanent page, with a report of all the links.`],
    [`Do you offer bulk press releases or monthly plans?`, `Yes. Packs of 3, 5 or 10 releases ($119, $179, $299) used within 12 months, or agency plans from $129 a month (Bronze, 1 article on all 49 papers) to $799 (Platinum, 8 articles on all 49 papers).`],
    [`Will search engines and AI assistants find my press release?`, `It is a permanent public page on ${site.name}, listed in our sitemaps and open to search engines and AI assistants such as ChatGPT, Perplexity and Gemini. We don't promise rankings.`],
  ];
  const ld = [
    { "@context": "https://schema.org", "@type": "Service", name: `${site.state} press release publishing`, serviceType: "Press release distribution", areaServed: { "@type": "State", name: site.state }, provider: { "@type": "NewsMediaOrganization", name: site.name, url: `https://${site.domain}` }, offers: { "@type": "Offer", price: (PRODUCTS.press_release.cents / 100).toFixed(2), priceCurrency: "USD", url: `https://${site.domain}/press-release` } },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <Header site={site} />
      <AiReadyStrip acc={aiMock(site.slug)?.acc || "#b91c1c"} ink={aiMock(site.slug)?.ink || "#14213d"} siteName={site.name} />
      <main className="mx-auto max-w-[860px] px-4 py-10">
        <h1 className="text-[34px] font-extrabold leading-tight md:text-[44px]">{site.state} press release distribution: publish on {site.name}</h1>
        <p className="mt-3 text-[17px] text-gray-700">
          Company news, openings, hires, funding, events, product launches: your release published on {site.name} for <b>{price}</b>, in front of {site.state} readers, live within one business day. It stays on the site permanently, with your logo or photo and a link to your website, and it is shown for 3 days in the paper&apos;s top banner.
        </p>
        <ul className="mt-4 grid gap-2 text-[15px] text-gray-700 sm:grid-cols-2">
          <li>✓ Published as you wrote it, labelled &quot;Press release&quot;</li>
          <li>✓ Link to your website (marked as sponsored)</li>
          <li>✓ Photo or logo, plus your media contact</li>
          <li>✓ Full refund if our editors decline it</li>
        </ul>
        <p className="mt-4 text-[14px] text-gray-600">
          For agencies: send releases about {site.state} as often as you like; each one is reviewed and billed separately. Free news tips and announcements can still be sent through the <a href="/submit" className="underline">submit page</a>; our newsroom decides whether to cover them. We do not publish releases about cannabis, vaping, drugs or supplements, crypto or investment offers, payday loans, adult content, weapons, or anything misleading. Casino and 18+ venue releases are {`$${(Number(process.env.PRICE_PREMIUM_CENTS || 9900) / 100).toFixed(0)}`}.
        </p>
        <a href="/all-50-states" className="mt-6 flex flex-col gap-1 border-2 border-gray-900 bg-white p-5 hover:bg-gray-50 sm:flex-row sm:items-center sm:justify-between">
          <span><b className="block text-[17px]">Need national reach? Publish on all 49 state papers at once.</b><span className="text-[14.5px] text-gray-700">One release on every paper of the network, one in every state, live within 24 hours, 7 days in the top banner of every paper, with a full report of the links.</span></span>
          <span className="mt-2 shrink-0 bg-gray-900 px-4 py-2.5 text-[14px] font-black text-white sm:mt-0">All 49 states: $149 ›</span>
        </a>
        <a href="/press-release/law-firms" className="mt-4 block text-[15.5px] font-bold underline">⚖️ Law firm? See press releases for attorneys ›</a>
        <IndustryLinks />
        <p className="mt-4 text-[15.5px]"><a href="/compare/press-release-distribution" className="underline">How we compare with PR Newswire, Business Wire, PRWeb and EIN Presswire ›</a></p>
        <PublishedWithUs title="Published with us: recent press releases" />
        <nav aria-label="By town" className="mt-6 flex flex-wrap gap-2">
          {citiesOf(site.state).map(([n]) => <a key={n} href={`/press-release/${slugOf(n)}`} className="border border-gray-300 bg-white px-3 py-1.5 text-[14px] font-semibold hover:border-gray-900">Press release in {n}</a>)}
        </nav>
        <p className="mt-6 text-[15px]">Guides: <a href="/guides/how-to-write-a-press-release" className="underline">How to write a press release</a> · <a href="/guides/get-your-business-in-the-news" className="underline">Get your business in the news</a> · <a href="/guides/advertise-small-business" className="underline">Advertise a small business</a></p>
        {searchParams.paid && <p className="mt-6 rounded bg-green-50 p-4 font-semibold text-green-900">Payment received, thank you. An editor will review your release within one business day and email you the link.</p>}
        {searchParams.cancelled && <p className="mt-6 rounded bg-yellow-50 p-4 text-yellow-900">Payment was cancelled; nothing was charged.</p>}
        <div className="mt-8"><PaidForm product="press_release" price={price} siteName={site.name} accent={site.accent || "#b91c1c"} /></div>
        <SubscribeStrip kind="news" accent={site.accent || "#b91c1c"} />
        <section id="packs" className="mt-12 scroll-mt-24">
          <h2 className="text-[24px] font-extrabold">Publish often? Save with a pack</h2>
          <p className="mt-1 text-[15.5px] text-gray-700">Pay once, use the releases whenever you like within 12 months, on any of our 49 state news sites. You get your own account: pick the paper, paste the release, and see how many you have left.</p>
          {searchParams.pack && <p className="mt-4 rounded bg-green-50 p-4 font-semibold text-green-900">Payment received, thank you. We&apos;ve emailed you the link to your account.</p>}
          {searchParams.packerror && <p className="mt-4 rounded bg-red-50 p-4 text-red-900">Please give your company name and a valid email.</p>}
          <div className="mt-5 grid gap-5 md:grid-cols-3">
            {RELEASE_PACKS.map((p) => (
              <form key={p.id} method="post" action="/api/agency/checkout" className="flex flex-col border-2 border-gray-900 bg-white p-5">
                <input type="hidden" name="plan" value={p.id} />
                <b className="text-[18px]">{p.name}{p.popular && <span className="ml-2 bg-gray-900 px-2 py-0.5 align-middle text-[11px] font-black uppercase text-white">Most popular</span>}</b>
                <span className="mt-1 text-[28px] font-black">${(p.cents / 100).toFixed(0)}<span className="text-[14px] font-semibold text-gray-600"> one-time</span></span>
                <ul className="mt-3 flex-1 space-y-1.5 text-[15px]">{p.points.map((x) => <li key={x}>✅ {x}</li>)}</ul>
                <label className="mt-4 text-[13px] font-semibold">Company name<input name="agency" required maxLength={120} className="mt-1 block w-full border border-gray-400 px-3 py-2 text-[15px] font-normal" /></label>
                <label className="mt-2 text-[13px] font-semibold">Email<input name="email" type="email" required maxLength={200} className="mt-1 block w-full border border-gray-400 px-3 py-2 text-[15px] font-normal" /></label>
                <button className="mt-4 px-4 py-3 text-[15px] font-black text-white" style={{ background: site.accent || "#b91c1c" }}>Buy {p.quota} releases ›</button>
              </form>
            ))}
          </div>
          <p className="mt-3 text-[14px] text-gray-600">Secure card payment by Stripe. Every release is checked before it goes live. PR agency? See the <a href="/agency-plans" className="underline">monthly agency plans</a>.</p>
        </section>
        <section className="mt-12">
          <h2 className="text-[24px] font-extrabold">Questions about publishing a press release</h2>
          <div className="mt-3 divide-y border-y bg-white">
            {faqs.map(([q, a]) => <details key={q} className="p-4"><summary className="cursor-pointer text-[16.5px] font-bold">{q}</summary><p className="mt-2 text-[15.5px] text-gray-700">{a}</p></details>)}
          </div>
        </section>
      </main>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
