import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { siteFromHeaders, slugOf } from "@/lib/topic-page";
import { serviceTownsOf } from "@/config/service-towns";
import { siteStories } from "@/lib/related-stories";
import { categoryCounts } from "@/lib/directory";
import { PRODUCTS } from "@/lib/paid";
import { SpecialPage } from "@/lib/special-page";
import PaidForm from "@/components/PaidForm";
import { aState } from "@/lib/seo-text";

/**
 * Town pages for the other things people ask search engines and AI assistants
 * about a town: placing an obituary (/place-an-obituary/{town}) and advertising
 * a business (/advertise/{town}). Same rules as the press-release town pages:
 * each carries the town's own recent stories and figures, and stays noindex
 * until the paper has 3+ recent stories from the town.
 */
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const usd = (c: number) => `$${(c / 100).toFixed(0)}`;
type Kind = "obituary" | "advertise";
const BASE: Record<Kind, string> = { obituary: "/place-an-obituary", advertise: "/advertise" };

function load(slug: string) {
  const site = siteFromHeaders();
  const city = serviceTownsOf(site.state).find((n) => slugOf(n) === slug) || null;
  return { site, city };
}

export async function cityServiceMeta(kind: Kind, slug: string): Promise<Metadata> {
  const { site, city } = load(slug);
  if (!city) return { robots: { index: false } };
  const n = (await siteStories(site.slug, `\\m${esc(city)}\\M`, 30, 10)).length;
  const obit = usd(PRODUCTS.obituary.cents), ad = usd(PRODUCTS.sponsored.cents);
  return kind === "obituary"
    ? {
        title: `Place an Obituary in ${city}, ${site.stateAbbr}: Online Obituary with Photo (${obit})`,
        description: `Publish an obituary for a loved one from ${city} on ${site.name}, the ${site.state} news site: ${obit} with a photo, online within one business day, permanent, easy to share with family. Free help writing it.`,
        alternates: { canonical: `https://${site.domain}${BASE.obituary}/${slug}` },
        robots: n >= 3 ? undefined : { index: false, follow: true },
      }
    : {
        title: `Advertise Your Business in ${city}, ${site.stateAbbr}: Local News Feature (${ad})`,
        description: `Advertise a ${city} business on ${site.name}, the ${site.state} news site: a sponsored story for ${ad}, or ${usd(PRODUCTS.featured.cents)} with 7 days on the homepage. Permanent, with your website link, live within one business day.`,
        alternates: { canonical: `https://${site.domain}${BASE.advertise}/${slug}` },
        robots: n >= 3 ? undefined : { index: false, follow: true },
      };
}

export async function CityServicePage({ kind, slug }: { kind: Kind; slug: string }) {
  const { site, city } = load(slug);
  if (!city) notFound();
  const others = serviceTownsOf(site.state).filter((n) => n !== city);
  const nav = (
    <nav aria-label="Other towns" className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
      <b>{kind === "obituary" ? "Obituaries" : "Advertising"} in other {site.state} towns:</b>
      {others.map((n) => <a key={n} href={`${BASE[kind]}/${slugOf(n)}`} className="hover:underline">{n}</a>)}
    </nav>
  );
  const also = (
    <p className="mt-6 text-[15px]">
      Also in {city}: <a href={`/press-release/${slug}`} className="font-semibold underline">press releases</a>
      {kind === "obituary" ? <> · <a href={`/advertise/${slug}`} className="font-semibold underline">advertising</a></> : <> · <a href={`/place-an-obituary/${slug}`} className="font-semibold underline">obituaries</a></>}
      {" "}· <a href="/directory" className="font-semibold underline">business guide</a>
    </p>
  );

  if (kind === "obituary") {
    const p = usd(PRODUCTS.obituary.cents);
    return (
      <SpecialPage
        site={site}
        path={`${BASE.obituary}/${slug}`}
        h1={`Place an obituary in ${city}, ${site.stateAbbr}`}
        answer={`Families in ${city} can publish an obituary on ${site.name}, the ${site.state} news site, for ${p} with a photo. It goes online within one business day, stays permanently, and has its own page to share with relatives and friends, plus service details and memorial wishes. Free help writes it from the details you give; you review everything before paying.`}
        storiesTitle={`Recent ${city} news on ${site.name}`}
        storiesPattern={`\\m${esc(city)}\\M`}
        source={`${site.name} · obituaries`}
        offer={{ name: `Online obituary in ${city}, ${site.stateAbbr}`, cents: PRODUCTS.obituary.cents, audience: `families in ${city}` }}
        faqs={[
          [`How much does an obituary cost in ${city}?`, `${p} on ${site.name}, one-time, with a photo. Print newspapers often charge hundreds of dollars for a short notice; an online obituary here has no length limit.`],
          [`How fast is an obituary published?`, `Within one business day after payment, usually the same day, so it can be shared before the service.`],
          [`What should an obituary include?`, `Full name, age, town, date of passing, a short life story, family members, and the service date and place. Our “Write it for me” helper puts these in order; you can change every word.`],
          [`Can a funeral home place it for the family?`, `Yes. Funeral homes in ${city} can place obituaries for families; the family's details and the funeral home's name appear on the page.`],
          [`Does the obituary stay online?`, `Yes, permanently, with its own link. You get a certificate of publication and a printable page.`],
        ]}
      >
        <section>
          <h2 className="text-[24px] font-black">Place an obituary for a loved one from {city}</h2>
          <ul className="mt-4 space-y-1.5 text-[16px]">
            <li>✅ {p}, with a photo, no word limit</li>
            <li>✅ Online within one business day, permanently</li>
            <li>✅ Service details and memorial wishes on the page</li>
            <li>✅ A page to share by text, email and social media</li>
            <li>✅ Gentle help writing it, from your details only</li>
          </ul>
          <div className="mt-6"><PaidForm product="obituary" price={p} siteName={site.name} accent={site.accent || "#b91c1c"} /></div>
          {also}
          {nav}
        </section>
      </SpecialPage>
    );
  }

  const p = usd(PRODUCTS.sponsored.cents), feat = usd(PRODUCTS.featured.cents);
  const counts = await categoryCounts(site.slug, slug).catch(() => ({} as Record<string, number>));
  const listed = Object.values(counts).reduce((a, b) => a + b, 0);
  return (
    <SpecialPage
      site={site}
      path={`${BASE.advertise}/${slug}`}
      h1={`Advertise your business in ${city}, ${site.stateAbbr}`}
      answer={`${city} businesses advertise on ${site.name}, the ${site.state} news site, with a sponsored story for ${p}, or ${feat} with 7 days on the homepage. The story is written in news style, labelled "Sponsored", stays online permanently with a link to your website, and goes live within one business day. Free help writes it from your facts.`}
      storiesTitle={`Recent ${city} news on ${site.name}`}
      storiesPattern={`\\m${esc(city)}\\M`}
      source={`${site.name} · advertising`}
      offer={{ name: `Sponsored story for a ${city} business`, cents: PRODUCTS.sponsored.cents, audience: `businesses in ${city}` }}
      faqs={[
        [`How much does it cost to advertise in ${city} local news?`, `${p} for a sponsored story on ${site.name}, one-time; ${feat} adds 7 days on the homepage. No contract, no monthly fee.`],
        [`What is a sponsored story?`, `An article about your business in news style: an opening, a new service, an event, a milestone. It is labelled "Sponsored" so readers know it is paid, and it links to your website.`],
        [`Is it good for Google and AI search?`, `It stays online permanently on ${aState(site.state)} news site, is in the site's sitemap and is announced to search engines, so people searching for ${city} businesses can find it. The link is marked rel="sponsored", as Google requires for paid links.`],
        [`What can't be advertised?`, `Cannabis, vaping, drugs or supplements, crypto offers, payday loans, adult content and weapons. Casinos and 18+ venues have a separate price.`],
        [`Is there a free option?`, `Yes: a free listing in the ${site.state} business guide${listed > 0 ? `, where ${listed} ${city} businesses are already listed` : ""}.`],
      ]}
    >
      <section>
        <h2 className="text-[24px] font-black">Tell {city} about your business</h2>
        <ul className="mt-4 space-y-1.5 text-[16px]">
          <li>✅ A news-style story about your business: {p}</li>
          <li>✅ Or 7 days on the {site.name} homepage: {feat}</li>
          <li>✅ Permanent, with your website link and a photo</li>
          <li>✅ Free AI writing help and a check before you pay</li>
          <li>✅ Live within one business day; delivery report by email</li>
        </ul>
        <div className="mt-6"><PaidForm product="sponsored" price={p} siteName={site.name} accent={site.accent || "#b91c1c"} /></div>
        <a href="/directory/join" className="mt-6 block border-2 border-gray-900 bg-white p-5 hover:bg-gray-50">
          <b className="block text-[17px]">Just starting? List your {city} business free.</b>
          <span className="text-[14.5px] text-gray-700">A free page in the {site.state} business guide, with reviews and a contact button.</span>
        </a>
        {also}
        {nav}
      </section>
    </SpecialPage>
  );
}

/** Town links for the state-level obituary and advertising pages. */
export function CityServiceLinks({ kind }: { kind: Kind }) {
  const site = siteFromHeaders();
  const towns = serviceTownsOf(site.state);
  if (!towns.length) return null;
  return (
    <nav aria-label="By town" className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
      <b>{kind === "obituary" ? "Obituaries" : "Advertising"} by town:</b>
      {towns.map((n) => <a key={n} href={`${BASE[kind]}/${slugOf(n)}`} className="hover:underline">{n}</a>)}
    </nav>
  );
}
