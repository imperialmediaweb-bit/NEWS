import PackForms from "@/components/PackForms";
import { ARTICLE_PACKS } from "@/lib/agency-plans";
import SubscribeStrip from "@/components/SubscribeStrip";
import type { Metadata } from "next";
import { siteFromHeaders } from "@/lib/topic-page";
import { sites } from "@/config/sites";
import { PRODUCTS } from "@/lib/paid";
import { SpecialPage } from "@/lib/special-page";
import PaidForm from "@/components/PaidForm";
import pool from "@/lib/db";
import { PRESS_INDUSTRIES, LAW_FIRMS_INDUSTRY } from "@/config/press-industries";

/**
 * For agencies, PR firms and SEO teams: sponsored articles on this paper, or
 * on all 50 state papers at once, with honest terms (labelled, rel="sponsored").
 */
export const dynamic = "force-dynamic";
const usd = (c: number) => `$${(c / 100).toFixed(0)}`;

export async function generateMetadata(): Promise<Metadata> {
  const site = siteFromHeaders();
  return {
    title: `Sponsored Posts and Advertorials on U.S. Local News Sites: ${site.state} (${usd(PRODUCTS.sponsored.cents)}) or All 49 States ($149)`,
    description: `Sponsored articles (advertorials) on ${site.name}: ${usd(PRODUCTS.sponsored.cents)} each, permanent, labelled, live within one business day. All 49 state news sites: $149.`,
    alternates: { canonical: `https://${site.domain}/sponsored-posts` },
  };
}

export default async function SponsoredPosts({ searchParams }: { searchParams: { pack?: string; packerror?: string } }) {
  const site = siteFromHeaders();
  const p = usd(PRODUCTS.sponsored.cents), feat = usd(PRODUCTS.featured.cents);
  const papers = Object.values(sites).sort((a, b) => a.state.localeCompare(b.state));
  // real sponsored stories and releases already published on the network, as examples
  const { rows: examples } = await pool.query<{ title: string; slug: string; category: string; domain: string }>(
    `SELECT a.title, a.slug, a.category, s.domain FROM articles a JOIN sites s ON s.id = a.site_id
      WHERE a.category IN ('sponsored', 'press-release') AND a.published_at > now() - interval '120 days'
      ORDER BY a.published_at DESC LIMIT 8`).catch(() => ({ rows: [] as { title: string; slug: string; category: string; domain: string }[] }));
  return (
    <SpecialPage
      site={site}
      path="/sponsored-posts"
      h1={`Sponsored posts on ${site.name} and 49 U.S. state news sites`}
      answer={`Agencies, PR firms and brands publish sponsored articles on ${site.name}, the ${site.state} news site, for ${p} per article (${feat} with 7 days on the homepage), or on all 49 state news sites of the network for $149. Articles are published as written after a review, labelled "Sponsored", permanent, live within one business day, with links marked rel="sponsored" as Google requires.`}
      storiesTitle={`Recent news on ${site.name}`}
      storiesPattern={`\\m(business|company|announces)\\M`}
      source={`${site.name} · advertising`}
      offer={{ name: `Sponsored article on ${site.name}`, cents: PRODUCTS.sponsored.cents, audience: "agencies, PR firms and brands" }}
      faqs={[
        ["How much is a sponsored post?", `${p} per article on ${site.name}, ${feat} with 7 days on the homepage, or $149 for the same article on all 49 state news sites. One-time, no contract.`],
        ["Is a sponsored post the same as an advertorial?", `Yes. Advertorial, sponsored article and sponsored post are names for the same thing: an article you pay for, labelled "Sponsored". On ${site.name} it costs ${p}.`],
        ["Are the links do-follow?", `No. Links in paid content are marked rel="sponsored", as Google's rules require. That keeps your client and our sites safe from penalties; the value is the placement on a real state news site, its readers and search visibility.`],
        ["Is the article labelled?", `Yes, "Sponsored" (or "Press release" for releases). We never pass paid content off as our own reporting.`],
        ["Do you offer agency volume?", "Yes. Packs, paid once and used within 12 months: 3 articles for $119, 5 for $179 or 10 for $299, each on one paper you pick. Plans: 1 to 8 articles a month on all 49 papers, from $129 a month or $1,161 a year."],
        ["What is not accepted?", "Cannabis, vaping, drugs or supplements, crypto offers, payday loans, adult content, weapons, and casino content except at the separate 18+ price."],
        ["Can you write the article?", "Use “Write it for me” in the form: it drafts the article from your facts only, and “Check my text” reviews it before you pay."],
        ["How fast is it published?", "Usually within 30 minutes of payment after an automatic review, always within one business day. You get the link by email."],
        ["Can I add photos?", "Yes, up to 3: the first is the main image, the others appear inside the article. Without a photo we add a fitting one, so no article runs without an image."],
        ["How long can the article be?", "Up to about 1,000 words (6,000 characters). Headline of 8 words or more, at least one full paragraph."],
        ["Does it stay online?", "Yes, permanently. It is in the news sitemap, sent to search engines at publication, and stays at the same address."],
        ["What if you decline it?", "You get a full refund. We decline only content in the categories we don't accept, or claims we can't publish."],
        ["How do I pay?", "By card through Stripe at checkout. You receive a receipt; the price is the same for every client, with no hidden fees."],
        ["Who reads these sites?", `${site.name} covers ${site.state} news, weather, business and local events every day. Each paper in the network covers its own state.`],
      ]}
    >
      <section>
        <h2 className="text-[24px] font-black">Publish a sponsored article</h2>
        <ul className="mt-4 space-y-1.5 text-[16px]">
          <li>✅ {site.name}: {p} per article, {feat} with 7 days on the homepage</li>
          <li>✅ All 49 state news sites: $149 for one article on every paper</li>
          <li>✅ Permanent, labelled, in the sitemap, announced to search engines</li>
          <li>✅ Live within one business day; certificate and delivery report</li>
        </ul>
        <div className="mt-6"><PaidForm product="sponsored" price={p} siteName={site.name} accent={site.accent || "#b91c1c"} /></div>
        <h2 className="mt-10 text-[22px] font-black">How it works</h2>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[16px]">
          <li>Write the headline and the article in the form, or let “Write it for me” draft it from your facts.</li>
          <li>Add up to 3 photos and your website link.</li>
          <li>Pay by card ({p}, or {feat} with 7 days on the homepage).</li>
          <li>It goes live, labelled “Sponsored”, and you get the link and a certificate by email.</li>
        </ol>
        <h2 className="mt-10 text-[22px] font-black">Who publishes here</h2>
        <ul className="mt-3 space-y-1.5 text-[16px]">
          <li><b>PR and SEO agencies</b> placing client stories on a real {site.state} news site.</li>
          <li><b>Law firms, clinics and real estate teams</b> announcing awards, cases, openings and hires.</li>
          <li><b>Local businesses</b> telling {site.state} readers about a launch, an event or a milestone.</li>
          <li><b>Brands and producers</b> publishing opinion pieces and stories, clearly labelled.</li>
        </ul>
        {examples.length > 0 && (
          <>
            <h2 className="mt-10 text-[22px] font-black">Recently published on the network</h2>
            <ul className="mt-3 space-y-1.5 text-[15.5px]">
              {examples.map((x) => (
                <li key={x.domain + x.slug}><a href={`https://${x.domain}/${x.category}/${x.slug}`} className="underline">{x.title}</a> <span className="text-gray-500">· {x.domain}</span></li>
              ))}
            </ul>
          </>
        )}
        <a href="/all-50-states" className="mt-6 flex flex-col gap-1 border-2 border-gray-900 bg-white p-5 hover:bg-gray-50 sm:flex-row sm:items-center sm:justify-between">
          <span><b className="block text-[17px]">One article on all 49 state news sites</b><span className="text-[14.5px] text-gray-700">Live within 24 hours, with a report of every link.</span></span>
          <span className="mt-2 shrink-0 bg-gray-900 px-4 py-2.5 text-[14px] font-black text-white sm:mt-0">All 49 states: $149 ›</span>
        </a>
        <PackForms packs={ARTICLE_PACKS} noun="articles" accent={site.accent || "#b91c1c"} paid={!!searchParams.pack} error={!!searchParams.packerror} />
        <SubscribeStrip kind="news" accent={site.accent || "#b91c1c"} />
        <nav aria-label="By field" className="mt-8 flex flex-wrap gap-x-4 gap-y-2 text-[14.5px]">
          <b>Sponsored articles by field:</b>
          {[LAW_FIRMS_INDUSTRY, ...PRESS_INDUSTRIES].map((x) => <a key={x.slug} href={`/sponsored-posts/${x.slug}`} className="hover:underline">{x.name}</a>)}
        </nav>
        <nav aria-label="Network" className="mt-8 flex flex-wrap gap-x-4 gap-y-2 text-[14.5px]">
          <b>The network:</b>
          {papers.map((x) => <a key={x.slug} href={`https://${x.domain}/sponsored-posts`} className="hover:underline">{x.name}</a>)}
        </nav>
      </section>
    </SpecialPage>
  );
}
