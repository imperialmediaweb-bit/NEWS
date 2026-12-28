import PublishedWithUs from "@/components/PublishedWithUs";
import type { Metadata } from "next";
import { siteFromHeaders, slugOf } from "@/lib/topic-page";
import { citiesOf } from "@/lib/local-data";
import { PRODUCTS } from "@/lib/paid";
import { SpecialPage } from "@/lib/special-page";
import PaidForm from "@/components/PaidForm";
import { FieldAreas, advertorialFaq } from "@/lib/press-industry-page";

/**
 * "Press releases for law firms in {State}": the same $49 release as
 * /press-release, written for attorneys (awards, new partners, offices,
 * rankings), with a real release from the network as the example.
 */
export const dynamic = "force-dynamic";
const EXAMPLE = {
  title: "Kirk Stange named to Missouri Lawyers Media's 2026 Power List of 30 leading family law attorneys",
  url: "https://missouri-express.com/sponsored/kirk-stange-named-to-missouri-lawyers-media-s-2026-power-list-of-30-leading-family-law-attorneys-1",
  paper: "Missouri Express",
};

export async function generateMetadata(): Promise<Metadata> {
  const site = siteFromHeaders();
  const price = `$${(PRODUCTS.press_release.cents / 100).toFixed(0)}`;
  return {
    title: `Law Firm Press Release Distribution in ${site.state} (${price})`,
    description: `Press releases and advertorials for ${site.state} law firms: ${price} on ${site.name}, permanent, with your firm's link. All 49 states: $149.`,
    alternates: { canonical: `https://${site.domain}/press-release/law-firms` },
  };
}

export default function LawFirmPressRelease() {
  const site = siteFromHeaders();
  const price = `$${(PRODUCTS.press_release.cents / 100).toFixed(0)}`;
  const cities = citiesOf(site.state).map(([n]) => n).slice(0, 8);
  const topics = [
    ["🏆", "Awards and rankings", "Super Lawyers, Best Lawyers, Power Lists, bar association honors."],
    ["🤝", "New attorneys and partners", "A new associate, a partner promotion, a lateral hire."],
    ["🏢", "Offices and expansions", "A new office in a city, a new practice area, a merger."],
    ["📄", "Lawsuits filed", "A complaint your firm filed, written as allegations: the court, the parties, what is claimed."],
    ["⚖️", "Verdicts and settlements", "A result the client agreed to make public, with the court and the year."],
    ["🎤", "Talks and community work", "Speaking at a CLE, a pro bono program, a scholarship."],
  ];
  return (
    <SpecialPage
      site={site}
      path="/press-release/law-firms"
      h1={`Press release distribution for law firms in ${site.state}`}
      answer={`${site.state} law firms publish their news on ${site.name} for ${price}: awards and rankings, lawsuits filed, verdicts, new attorneys and offices. The release goes live usually within 30 minutes of payment (always within one business day), stays online permanently with a link to the firm's website, and is labelled "Press release" and "Attorney Advertising", as state bar rules expect.`}
      storiesTitle={`Recent legal news on ${site.name}`}
      storiesPattern={`\\m(attorney|law firm|lawyer|court)\\M`}
      source={`${site.name} · press releases`}
      offer={{ name: `Press release for law firms in ${site.state}`, cents: PRODUCTS.press_release.cents, audience: "law firms and attorneys" }}
      faqs={[
        [`Can a law firm publish a press release on ${site.name}?`, `Yes. Law firms publish awards, new attorneys, office openings and rankings for ${price}. The release is published as written, after a review, within one business day.`],
        ["Is it labelled as attorney advertising?", `Yes. Releases from law firms carry an "Attorney Advertising" label along with "Press release", so the firm stays on the right side of state bar advertising rules.`],
        ["Do we get a link to our website?", "Yes, a permanent link to your firm's site, marked rel=\"sponsored\" as search engines require for paid content, plus your logo or photo."],
        ["We have offices in several states. Can we publish in each?", `Yes. The network has a news site in every state. Publish in ${site.name} for ${price}, or on all 49 state papers at once for $149.`],
        [`How much does a law firm press release cost in ${site.state}?`, `${price} on ${site.name}, $94 on 10 state papers of one region, or $149 on all 49 state news sites. One-time, no contract, full refund if declined.`],
        advertorialFaq("law-firms", "law firms and attorneys", site.state, site.name),
        ["Can we announce a lawsuit our firm filed?", "Yes, written as allegations: what the complaint says, the court and the case number if public, and that the claims have not been proven. Avoid naming private people who are not parties."],
        ["Can we announce a Super Lawyers, Best Lawyers or Power List honor?", "Yes, it is the most common law firm release. Name the attorney, the list, the year and the publisher of the ranking."],
        ["Can we add photos?", "Yes, up to 3: attorney headshots, the office, the award. Without a photo we add a fitting one."],
        ["Does it help our firm show up in Google and ChatGPT?", "The release stays on a real state news site permanently and is indexed by search engines, so people searching your firm or attorney can find it. We do not promise rankings."],
        ["We don't have the text ready.", "Use “Write it for me” in the form: give the facts (who, what, when) and it drafts the release from them only. You review and change it before paying."],
      ]}
    >
      <section>
        <h2 className="text-[24px] font-black">What law firms publish</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {topics.map(([i, t, d]) => (
            <div key={t} className="rounded-2xl bg-white p-4 ring-1 ring-black/10">
              <p className="text-[17px] font-bold"><span aria-hidden>{i} </span>{t}</p>
              <p className="mt-1 text-[15px] text-gray-700">{d}</p>
            </div>
          ))}
        </div>

        <a href={EXAMPLE.url} className="mt-6 block rounded-2xl border-2 border-gray-900 bg-white p-5 hover:bg-gray-50">
          <span className="text-[12px] font-black uppercase tracking-[.18em] text-gray-500">A recent release from a law firm · {EXAMPLE.paper}</span>
          <b className="mt-1 block font-serif text-[20px] leading-snug">{EXAMPLE.title}</b>
          <span className="mt-2 inline-block text-[14.5px] font-bold underline">Read the release ›</span>
        </a>

        <PublishedWithUs title="Law firms that published with us" pattern={"\\m(attorney|law firm|lawyer|lawsuit|legal)"} />
        <ul className="mt-6 space-y-1.5 text-[16px]">
          <li>✅ Published permanently on {site.name}, the {site.state} news site</li>
          <li>✅ Link to your firm&apos;s website, your logo or photo</li>
          <li>✅ “Attorney Advertising” label added for you</li>
          <li>✅ Free AI writing and a check against bar advertising rules before you pay</li>
          <li>✅ A Certificate of Publication for your records</li>
          <li>✅ Live usually within 30 minutes, always within one business day; delivery report by email</li>
          <li>✅ Up to 3 photos: headshots, office, the award</li>
        </ul>

        <FieldAreas slug="law-firms" place={site.state} />
        <h2 className="mt-8 text-[24px] font-black">Publish your firm&apos;s news</h2>
        <p className="mt-2 text-[16.5px] text-gray-700">No text yet? Click “Write it for me” and give the facts: the attorney, the award or the news, the date. Then “Check my text” reviews it for typos and for what state bar advertising rules usually object to. You can change everything before paying.</p>
        <div className="mt-6"><PaidForm product="press_release" price={price} siteName={site.name} accent={site.accent || "#b91c1c"} /></div>

        <a href="/all-50-states" className="mt-6 flex flex-col gap-1 border-2 border-gray-900 bg-white p-5 hover:bg-gray-50 sm:flex-row sm:items-center sm:justify-between">
          <span><b className="block text-[17px]">Offices in several states? Publish on all 49 state papers.</b><span className="text-[14.5px] text-gray-700">One release on every paper of the network, live within 24 hours.</span></span>
          <span className="mt-2 shrink-0 bg-gray-900 px-4 py-2.5 text-[14px] font-black text-white sm:mt-0">All 49 states: $149 ›</span>
        </a>
        {cities.length > 0 && (
          <nav aria-label="Towns" className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
            <b>Press releases by town:</b>
            {cities.map((n) => <a key={n} href={`/press-release/${slugOf(n)}`} className="hover:underline">{n}</a>)}
          </nav>
        )}
      </section>
    </SpecialPage>
  );
}
