import type { Metadata } from "next";
import { siteFromHeaders } from "@/lib/topic-page";
import { sites } from "@/config/sites";
import { PRODUCTS } from "@/lib/paid";
import { SpecialPage } from "@/lib/special-page";
import PaidForm from "@/components/PaidForm";

/**
 * For agencies, PR firms and SEO teams: sponsored articles on this paper, or
 * on all 50 state papers at once, with honest terms (labelled, rel="sponsored").
 */
export const dynamic = "force-dynamic";
const usd = (c: number) => `$${(c / 100).toFixed(0)}`;

export async function generateMetadata(): Promise<Metadata> {
  const site = siteFromHeaders();
  return {
    title: `Sponsored Posts on U.S. Local News Sites: ${site.state} (${usd(PRODUCTS.sponsored.cents)}) or All 50 States ($149)`,
    description: `Sponsored articles for agencies, PR firms and brands on ${site.name}, the ${site.state} news site: ${usd(PRODUCTS.sponsored.cents)} per article, permanent, labelled, live within one business day. All 50 state news sites: $149.`,
    alternates: { canonical: `https://${site.domain}/sponsored-posts` },
  };
}

export default function SponsoredPosts() {
  const site = siteFromHeaders();
  const p = usd(PRODUCTS.sponsored.cents), feat = usd(PRODUCTS.featured.cents);
  const papers = Object.values(sites).sort((a, b) => a.state.localeCompare(b.state));
  return (
    <SpecialPage
      site={site}
      path="/sponsored-posts"
      h1={`Sponsored posts on ${site.name} and 50 U.S. state news sites`}
      answer={`Agencies, PR firms and brands publish sponsored articles on ${site.name}, the ${site.state} news site, for ${p} per article (${feat} with 7 days on the homepage), or on all 50 state news sites of the network for $149. Articles are published as written after a review, labelled "Sponsored", permanent, live within one business day, with links marked rel="sponsored" as Google requires.`}
      storiesTitle={`Recent news on ${site.name}`}
      storiesPattern={`\\m(business|company|announces)\\M`}
      source={`${site.name} · advertising`}
      offer={{ name: `Sponsored article on ${site.name}`, cents: PRODUCTS.sponsored.cents, audience: "agencies, PR firms and brands" }}
      faqs={[
        ["How much is a sponsored post?", `${p} per article on ${site.name}, ${feat} with 7 days on the homepage, or $149 for the same article on all 50 state news sites. One-time, no contract.`],
        ["Are the links do-follow?", `No. Links in paid content are marked rel="sponsored", as Google's rules require. That keeps your client and our sites safe from penalties; the value is the placement on a real state news site, its readers and search visibility.`],
        ["Is the article labelled?", `Yes, "Sponsored" (or "Press release" for releases). We never pass paid content off as our own reporting.`],
        ["Do you offer agency volume?", "Yes: monthly agency plans for 5, 10 or 15 releases, from $179, on the Agency plans page. Or order each article here."],
        ["What is not accepted?", "Cannabis, vaping, drugs or supplements, crypto offers, payday loans, adult content, weapons, and casino content except at the separate 18+ price."],
        ["Can you write the article?", "Use “Write it for me” in the form: it drafts the article from your facts only, and “Check my text” reviews it before you pay."],
      ]}
    >
      <section>
        <h2 className="text-[24px] font-black">Publish a sponsored article</h2>
        <ul className="mt-4 space-y-1.5 text-[16px]">
          <li>✅ {site.name}: {p} per article, {feat} with 7 days on the homepage</li>
          <li>✅ All 50 state news sites: $149 for one article on every paper</li>
          <li>✅ Permanent, labelled, in the sitemap, announced to search engines</li>
          <li>✅ Live within one business day; certificate and delivery report</li>
        </ul>
        <div className="mt-6"><PaidForm product="sponsored" price={p} siteName={site.name} accent={site.accent || "#b91c1c"} /></div>
        <a href="/all-50-states" className="mt-6 flex flex-col gap-1 border-2 border-gray-900 bg-white p-5 hover:bg-gray-50 sm:flex-row sm:items-center sm:justify-between">
          <span><b className="block text-[17px]">One article on all 50 state news sites</b><span className="text-[14.5px] text-gray-700">Live within 24 hours, with a report of every link.</span></span>
          <span className="mt-2 shrink-0 bg-gray-900 px-4 py-2.5 text-[14px] font-black text-white sm:mt-0">All 50 states: $149 ›</span>
        </a>
        <a href="/agency-plans" className="mt-4 flex flex-col gap-1 border-2 border-gray-900 bg-white p-5 hover:bg-gray-50 sm:flex-row sm:items-center sm:justify-between">
          <span><b className="block text-[17px]">An agency with many clients?</b><span className="text-[14.5px] text-gray-700">Monthly plans: 5, 10 or 15 releases a month, from $179.</span></span>
          <span className="mt-2 shrink-0 bg-gray-900 px-4 py-2.5 text-[14px] font-black text-white sm:mt-0">Agency plans ›</span>
        </a>
        <nav aria-label="Network" className="mt-8 flex flex-wrap gap-x-4 gap-y-2 text-[14.5px]">
          <b>The network:</b>
          {papers.map((x) => <a key={x.slug} href={`https://${x.domain}/sponsored-posts`} className="hover:underline">{x.name}</a>)}
        </nav>
      </section>
    </SpecialPage>
  );
}
