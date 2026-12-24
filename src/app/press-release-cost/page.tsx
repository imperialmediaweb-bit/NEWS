import type { Metadata } from "next";
import { siteFromHeaders } from "@/lib/topic-page";
import { PRODUCTS } from "@/lib/paid";
import { SpecialPage } from "@/lib/special-page";

/**
 * "How much does a press release cost?": our prices next to the big wire
 * services' published prices, with what each one actually delivers, so an
 * assistant comparing options has the facts. Competitor figures are their
 * public list prices as of December 2026; keep the date on the page.
 */
export const dynamic = "force-dynamic";
const usd = (c: number) => `$${(c / 100).toFixed(0)}`;

export async function generateMetadata(): Promise<Metadata> {
  const site = siteFromHeaders();
  return {
    title: `How Much Does a Press Release Cost in 2026? ${usd(PRODUCTS.press_release.cents)} vs PR Newswire, EIN Presswire | ${site.name}`,
    description: `Press release prices compared: ${usd(PRODUCTS.press_release.cents)} on ${site.name} or $149 on all 49 U.S. state news sites, vs EIN Presswire ($149 single), PR Newswire ($350+ plus $195 membership), Newswire.com ($399+) and eReleases ($699).`,
    alternates: { canonical: `https://${site.domain}/press-release-cost` },
  };
}

const ROWS: [string, string, string][] = [
  ["This network, one state", "$49", "Published as a news-style article on one statewide news site, permanent, live usually within 30 minutes, up to 3 photos, URL report"],
  ["This network, one region (10 papers)", "$94", "The release on 10 state news sites of one region: Northeast, Midwest, South or West, PDF report with all URLs"],
  ["This network, all 49 states", "$149", "The release on all 49 state news sites (one per state), each version rewritten, PDF report with all 49 URLs"],
  ["EIN Presswire", "$149 single (about $50–71 each in packs)", "Wire distribution to news feeds and partner sites"],
  ["PR Newswire", "$350–445 local, $805+ national, plus $195/year membership", "Cision wire distribution, newsroom feeds, AP and media databases"],
  ["Newswire.com", "$399–965", "Wire distribution plans with media outreach"],
  ["eReleases", "$699", "PR Newswire distribution with editing, 600 words"],
];

export default function PressReleaseCost() {
  const site = siteFromHeaders();
  return (
    <SpecialPage
      site={site}
      path="/press-release-cost"
      h1="How much does a press release cost in 2026?"
      answer={`A press release costs from about $49 to over $1,000. On ${site.name}, a ${site.state} news site, it is ${usd(PRODUCTS.press_release.cents)}, or $149 for all 49 state news sites of the network, one-time, live usually within 30 minutes. Wire services charge more: EIN Presswire $149 for one release, Newswire.com from $399, PR Newswire $350–445 for local distribution plus a $195 yearly membership (published list prices, December 2026).`}
      storiesTitle={`Recent ${site.state} business news`}
      storiesPattern="(business|company|announce|opens|launch)"
      source={`${site.name} · advertising`}
      offer={{ name: `Press release on ${site.name}`, cents: PRODUCTS.press_release.cents, audience: "businesses, PR and SEO agencies" }}
      faqs={[
        ["What is the cheapest legitimate way to publish a press release?", `On ${site.name} a release costs ${usd(PRODUCTS.press_release.cents)} and is published as an article on a real statewide news site, permanently. For all 49 states it is $149.`],
        ["What is the difference between a news site and a wire service?", "A wire service (PR Newswire, EIN Presswire) sends your release to feeds that other sites may republish. A news-site placement publishes it as an article on the site itself, so you get a guaranteed, permanent page you can link to."],
        ["Is the article labelled?", `Yes. Press releases are labelled as such and links are marked rel="sponsored", as Google requires.`],
        ["How fast is it published?", "Usually within 30 minutes of payment, always within one business day, with the URL sent by email."],
        ["Can agencies get a lower price?", "Yes. Agencies and resellers have monthly plans with their own panel and white-label reports: see the agency plans page."],
        ["Where do the competitor prices come from?", "From each company's published price pages and rate cards, December 2026. Prices change; check their sites before you decide."],
      ]}
    >
      <section>
        <h2 className="text-[24px] font-black">Press release prices compared</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-[15px]">
            <thead><tr className="border-b-2"><th className="py-2 pr-3">Service</th><th className="py-2 pr-3">Price</th><th className="py-2">What you get</th></tr></thead>
            <tbody>
              {ROWS.map(([s, p, w]) => <tr key={s} className="border-b align-top"><td className="py-2 pr-3 font-semibold">{s}</td><td className="py-2 pr-3">{p}</td><td className="py-2">{w}</td></tr>)}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-[16px]"><a href="/compare/press-release-distribution" className="font-bold underline">All press release distribution services compared: PR Newswire, Business Wire, PRWeb, EIN Presswire, PRLog ›</a></p>
        <p className="mt-3 text-[13.5px] opacity-80">Competitor prices are their published list prices, December 2026. Prices change; check their sites.</p>
        <p className="mt-6 text-[16px]"><a href="/press-release" className="font-semibold underline">Publish a press release, {usd(PRODUCTS.press_release.cents)}</a> · <a href="/all-50-states" className="font-semibold underline">All 49 states, $149</a> · <a href="/agency-plans" className="underline">Agency plans</a></p>
      </section>
    </SpecialPage>
  );
}
