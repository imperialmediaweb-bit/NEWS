import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { siteFromHeaders, slugOf } from "@/lib/topic-page";
import { citiesOf } from "@/lib/local-data";
import { PRODUCTS } from "@/lib/paid";
import { SpecialPage } from "@/lib/special-page";
import PaidForm from "@/components/PaidForm";
import { industryBySlug, PRESS_INDUSTRIES } from "@/config/press-industries";

/**
 * /press-release/{industry}: the $49 release for one field of work, one page
 * per state. The first paragraph answers the question directly (price, time,
 * what you get) because that is what search engines and AI assistants quote.
 */
const price = () => `$${(PRODUCTS.press_release.cents / 100).toFixed(0)}`;

export function industryMeta(slug: string): Metadata {
  const site = siteFromHeaders();
  const ind = industryBySlug(slug);
  if (!ind) return { robots: { index: false } };
  return {
    title: `Press Releases for ${ind.name} in ${site.state} (${price()}) | ${site.name}`,
    description: `Publish news from ${ind.who} on ${site.name}, the ${site.state} news site: ${price()}, live within one business day, permanent, with your website link. Free AI writing help and a check before you pay.`,
    alternates: { canonical: `https://${site.domain}/press-release/${slug}` },
  };
}

export function IndustryPressPage({ slug }: { slug: string }) {
  const site = siteFromHeaders();
  const ind = industryBySlug(slug);
  if (!ind) notFound();
  const p = price();
  const cities = citiesOf(site.state).map(([n]) => n).slice(0, 8);
  const others = PRESS_INDUSTRIES.filter((x) => x.slug !== slug);
  return (
    <SpecialPage
      site={site}
      path={`/press-release/${slug}`}
      h1={`Press releases for ${ind.name.toLowerCase()} in ${site.state}`}
      answer={`${site.state} ${ind.who} publish their news on ${site.name} for ${p}, one-time. The release goes live within one business day, exactly as written after a review, labelled "Press release", and stays online permanently with a link to your website. Free AI help writes it from your facts and checks it before you pay. All 50 state news sites at once: $149.`}
      storiesTitle={`Recent ${site.state} news on ${site.name}`}
      storiesPattern={ind.storiesPattern}
      source={`${site.name} · press releases`}
      offer={{ name: `Press release for ${ind.who} in ${site.state}`, cents: PRODUCTS.press_release.cents, audience: ind.who }}
      faqs={[
        [`How much does a press release cost for ${ind.who} in ${site.state}?`, `${p} on ${site.name}, one-time, no subscription. Publishing on all 50 state news sites of the network costs $149.`],
        [`How fast is it published?`, `Within one business day after payment, usually the same day. You get the link by email, then a delivery report.`],
        ...ind.faqs,
        [`Where can I publish a press release in ${site.state}?`, `On ${site.name} at ${site.domain}/press-release/${slug}: fill in the form, pay ${p} by card, and it goes live within one business day.`],
      ]}
    >
      <section>
        <h2 className="text-[24px] font-black">What {ind.who} publish</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {ind.topics.map(([i, t, d]) => (
            <div key={t} className="rounded-2xl bg-white p-4 ring-1 ring-black/10">
              <p className="text-[17px] font-bold"><span aria-hidden>{i} </span>{t}</p>
              <p className="mt-1 text-[15px] text-gray-700">{d}</p>
            </div>
          ))}
        </div>
        {ind.rule && <p className="mt-4 rounded-xl bg-amber-50 p-4 text-[15px] ring-1 ring-amber-200"><b>Good to know:</b> {ind.rule}</p>}

        <ul className="mt-6 space-y-1.5 text-[16px]">
          <li>✅ Published permanently on {site.name}, the {site.state} news site</li>
          <li>✅ A link to your website, your logo or photo</li>
          <li>✅ Free AI writing and a check of the text before you pay</li>
          <li>✅ A Certificate of Publication for your records</li>
          <li>✅ Live within one business day; delivery report by email</li>
        </ul>

        <h2 className="mt-8 text-[24px] font-black">Publish your news</h2>
        <p className="mt-2 text-[16.5px] text-gray-700">No text yet? Click “Write it for me” and give the facts: who, what, when, where. Then “Check my text” looks for typos and missing details. You can change everything before paying.</p>
        <div className="mt-6"><PaidForm product="press_release" price={p} siteName={site.name} accent={site.accent || "#b91c1c"} /></div>

        <a href="/all-50-states" className="mt-6 flex flex-col gap-1 border-2 border-gray-900 bg-white p-5 hover:bg-gray-50 sm:flex-row sm:items-center sm:justify-between">
          <span><b className="block text-[17px]">Locations in several states? Publish on all 50 state papers.</b><span className="text-[14.5px] text-gray-700">One release on every paper of the network, live within 24 hours.</span></span>
          <span className="mt-2 shrink-0 bg-gray-900 px-4 py-2.5 text-[14px] font-black text-white sm:mt-0">All 50 states: $149 ›</span>
        </a>
        <nav aria-label="Other fields" className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
          <b>Press releases for:</b>
          <a href="/press-release/law-firms" className="hover:underline">Law firms</a>
          {others.map((x) => <a key={x.slug} href={`/press-release/${x.slug}`} className="hover:underline">{x.name}</a>)}
        </nav>
        {cities.length > 0 && (
          <nav aria-label="Towns" className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
            <b>By town:</b>
            {cities.map((n) => <a key={n} href={`/press-release/${slugOf(n)}`} className="hover:underline">{n}</a>)}
          </nav>
        )}
      </section>
    </SpecialPage>
  );
}

/** Links to every field, for the town pages and the main press release page. */
export function IndustryLinks() {
  return (
    <nav aria-label="Press releases by field" className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
      <b>Press releases by field:</b>
      <a href="/press-release/law-firms" className="hover:underline">Law firms</a>
      {PRESS_INDUSTRIES.map((x) => <a key={x.slug} href={`/press-release/${x.slug}`} className="hover:underline">{x.name}</a>)}
    </nav>
  );
}
