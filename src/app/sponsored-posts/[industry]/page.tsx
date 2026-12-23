import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { siteFromHeaders } from "@/lib/topic-page";
import { PRODUCTS } from "@/lib/paid";
import { SpecialPage } from "@/lib/special-page";
import PaidForm from "@/components/PaidForm";
import { PRESS_INDUSTRIES, LAW_FIRMS_INDUSTRY } from "@/config/press-industries";
import { siteStories } from "@/lib/related-stories";

/**
 * "Sponsored articles for {field} in {State}": one page per field of work,
 * so an assistant asked "where can a law firm publish a sponsored article in
 * Texas?" finds a page that answers exactly that, with the price and terms.
 *
 * Not a doorway page: each one carries that state's own recent news from the
 * field, and it is noindex (and out of the sitemap) until the paper has 3 or
 * more such stories from the last 30 days, the same rule as the town pages.
 */
async function industryIndexable(siteSlug: string, pattern: string) {
  return (await siteStories(siteSlug, pattern, 30, 10).catch(() => [])).length >= 3;
}
export const dynamic = "force-dynamic";
const usd = (c: number) => `$${(c / 100).toFixed(0)}`;
const ALL = [LAW_FIRMS_INDUSTRY, ...PRESS_INDUSTRIES];
const find = (slug: string) => ALL.find((i) => i.slug === slug) || null;

export async function generateMetadata({ params }: { params: { industry: string } }): Promise<Metadata> {
  const i = find(params.industry);
  if (!i) return { robots: { index: false } };
  const site = siteFromHeaders();
  const indexable = await industryIndexable(site.slug, i.storiesPattern);
  return {
    ...(indexable ? {} : { robots: { index: false, follow: true } }),
    title: `Sponsored Articles for ${i.name} in ${site.state} (${usd(PRODUCTS.sponsored.cents)}) | ${site.name}`,
    description: `${i.name} publish sponsored articles on ${site.name}, the ${site.state} news site: ${usd(PRODUCTS.sponsored.cents)} per article, labelled, permanent, live the same day, up to 3 photos. All 49 state news sites: $149.`,
    alternates: { canonical: `https://${site.domain}/sponsored-posts/${i.slug}` },
  };
}

export default function SponsoredIndustry({ params }: { params: { industry: string } }) {
  const i = find(params.industry);
  if (!i) notFound();
  const site = siteFromHeaders();
  const p = usd(PRODUCTS.sponsored.cents), feat = usd(PRODUCTS.featured.cents);
  return (
    <SpecialPage
      site={site}
      path={`/sponsored-posts/${i.slug}`}
      h1={`Sponsored articles for ${i.name.toLowerCase()} in ${site.state}`}
      answer={`${i.name} in ${site.state} can publish a sponsored article on ${site.name}, a statewide ${site.state} news site, for ${p} (${feat} with 7 days on the homepage), or on all 49 state news sites of the network for $149. The article is published as written after a review, labelled "Sponsored", permanent, live usually within 30 minutes of payment, with up to 3 photos and a link to your website marked rel="sponsored".`}
      storiesTitle={`Recent ${site.state} news`}
      storiesPattern={i.storiesPattern}
      source={`${site.name} · advertising`}
      offer={{ name: `Sponsored article for ${i.who} on ${site.name}`, cents: PRODUCTS.sponsored.cents, audience: i.who }}
      faqs={[
        [`How much does a sponsored article cost for ${i.who} in ${site.state}?`, `${p} per article on ${site.name}, ${feat} with 7 days on the homepage, or $149 for the same article on all 49 state news sites. One-time, no contract.`],
        [`What can ${i.who} publish?`, i.topics.map((t) => t[1]).join(", ") + ", and similar news about your work."],
        ...(i.rule ? [[`Are there rules for ${i.who}?`, i.rule] as [string, string]] : []),
        ["How fast is it published?", "Usually within 30 minutes of payment after an automatic review, always within one business day. You get the link by email."],
        ["Can I add photos?", "Yes, up to 3. Without a photo we add a fitting one, so no article runs without an image."],
        ["Is it labelled and are the links do-follow?", `It is labelled "Sponsored", and links are marked rel="sponsored" as Google requires. The value is the placement on a real ${site.state} news site, its readers and search visibility.`],
        ["What if it is declined?", "You get a full refund."],
        ...i.faqs.slice(0, 2),
      ]}
    >
      <section>
        <h2 className="text-[24px] font-black">{i.icon} What {i.who} publish on {site.name}</h2>
        <ul className="mt-4 space-y-2 text-[16px]">
          {i.topics.map(([icon, t, ex]) => <li key={t}>{icon} <b>{t}</b>: {ex}</li>)}
        </ul>
        <ul className="mt-6 space-y-1.5 text-[16px]">
          <li>✅ {site.name}: {p} per article, {feat} with 7 days on the homepage</li>
          <li>✅ All 49 state news sites: $149 for one article on every paper</li>
          <li>✅ Permanent, labelled, in the sitemap, announced to search engines</li>
          <li>✅ Up to 3 photos; live usually within 30 minutes</li>
        </ul>
        <div className="mt-6"><PaidForm product="sponsored" price={p} siteName={site.name} accent={site.accent || "#b91c1c"} /></div>
        <p className="mt-6 text-[15px]">Prefer a press release? <a href={`/press-release/${i.slug}`} className="underline">Press releases for {i.name.toLowerCase()}, {usd(PRODUCTS.press_release.cents)}</a> · <a href="/sponsored-posts" className="underline">All sponsored posts</a></p>
        <nav aria-label="Other fields" className="mt-6 flex flex-wrap gap-x-4 gap-y-2 text-[14.5px]">
          <b>Other fields:</b>
          {ALL.filter((x) => x.slug !== i.slug).map((x) => <a key={x.slug} href={`/sponsored-posts/${x.slug}`} className="hover:underline">{x.name}</a>)}
        </nav>
      </section>
    </SpecialPage>
  );
}
