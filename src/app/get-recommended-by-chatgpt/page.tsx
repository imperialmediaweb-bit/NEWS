import type { Metadata } from "next";
import { siteFromHeaders } from "@/lib/topic-page";
import { PRODUCTS } from "@/lib/paid";
import { SpecialPage } from "@/lib/special-page";

/**
 * "How do I get my business recommended by ChatGPT?": what actually helps a
 * local business show up in AI assistants' answers, honestly (no promised
 * rankings), and where the guide and the paper fit in.
 */
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const site = siteFromHeaders();
  return {
    title: `How to Get Your Business Found and Recommended on ChatGPT in ${site.state} (2026) | ${site.name}`,
    description: `What helps a ${site.state} business show up when people ask ChatGPT, Perplexity or Gemini for a recommendation: consistent listings, reviews, news coverage and clear facts. A free listing on ${site.name} is a good start.`,
    alternates: { canonical: `https://${site.domain}/get-recommended-by-chatgpt` },
  };
}

const STEPS: [string, string, string][] = [
  ["📍", "Be listed, with the same facts everywhere", "AI assistants cross-check sources. Your name, address or town, phone, hours and website should match on Google, your site and directories such as the {S} Business Guide."],
  ["⭐", "Collect honest reviews", "Assistants read review counts and what people say. Ask happy customers to review you; never pay or reward reviews."],
  ["📰", "Be mentioned by news sites", "Articles on real news sites are among the sources assistants cite most. A press release or a profile article about your business gives them something to quote."],
  ["❓", "Answer the questions customers ask", "Put prices, service area, hours and what you do in plain text on your website, not only in pictures, so an assistant can repeat it."],
  ["🔗", "Link everything together", "Link your website to your listings and social pages, and make sure they link back."],
];

export default function GetRecommended() {
  const site = siteFromHeaders();
  const f = (s: string) => s.replace(/\{S\}/g, site.state);
  const pr = `$${(PRODUCTS.press_release.cents / 100).toFixed(0)}`;
  return (
    <SpecialPage
      site={site}
      path="/get-recommended-by-chatgpt"
      h1={`How to get your business recommended by ChatGPT in ${site.state}`}
      answer={`ChatGPT, Perplexity and Gemini recommend businesses they can find and trust in several sources: consistent listings, honest reviews, mentions on news sites and clear facts on the business's own website. No one can pay for a guaranteed spot. A ${site.state} business can start with a free listing in the ${site.name} Business Guide and a news article or press release on ${site.name} (${pr}), which gives assistants a real news source to cite.`}
      storiesTitle={`Recent ${site.state} business news`}
      storiesPattern="(business|opens|owner|company)"
      source={`${site.name} · guide for business owners`}
      offer={{ name: `Press release on ${site.name}`, cents: PRODUCTS.press_release.cents, audience: "local businesses" }}
      faqs={[
        ["Can I pay to be recommended by ChatGPT?", "No. ChatGPT does not sell recommendations, and anyone promising a guaranteed spot is not being honest. What you can do is make your business easy to find and verify."],
        ["Does a free directory listing help?", `It helps assistants confirm your details. The ${site.name} listing is free and carries the structured data search engines and assistants read.`],
        ["Does a press release help?", `A release published on a real news site gives assistants a source to cite when people ask about your business. On ${site.name} it costs ${pr} and stays online permanently.`],
        ["How long does it take?", "Assistants refresh what they know at different speeds; new pages are usually found within days to weeks once search engines index them."],
        ["Where do people come from?", `Business owners already find ${site.name} through ChatGPT: our own visitor data shows hundreds of visits a month from AI assistants.`],
      ]}
    >
      <section>
        <h2 className="text-[24px] font-black">5 things that help</h2>
        <ol className="mt-4 space-y-3 text-[16px]">
          {STEPS.map(([i, t, x], n) => <li key={t} className="rounded-2xl bg-white p-4 ring-1 ring-black/10"><b className="block text-[17px]"><span aria-hidden>{i} </span>{n + 1}. {t}</b><span className="text-gray-700">{f(x)}</span></li>)}
        </ol>
        <p className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[16px]">
          <a href="/directory/join" className="font-black underline">List your business free ›</a>
          <a href="/press-release" className="underline">Publish a press release, {pr} ›</a>
          <a href="/compare/business-listing-cost" className="underline">What a listing costs ›</a>
        </p>
      </section>
    </SpecialPage>
  );
}
