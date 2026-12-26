import { usdYear, YEAR_RULE } from "@/lib/yearly";
import PublishedWithUs from "@/components/PublishedWithUs";
import type { Metadata } from "next";
import { siteFromHeaders } from "@/lib/topic-page";
import { SpecialPage } from "@/lib/special-page";
import { AGENCY_PLANS_ON_SALE } from "@/lib/agency-plans";
const AGENCY_PLANS = AGENCY_PLANS_ON_SALE();
import { sites } from "@/config/sites";

/** Monthly plans for PR agencies: card payment through Stripe, releases sent by email. */
export const dynamic = "force-dynamic";
const usd = (c: number) => `$${(c / 100).toFixed(0)}`;

export async function generateMetadata(): Promise<Metadata> {
  const site = siteFromHeaders();
  return {
    title: `White-Label Press Release Plans for PR Agencies and Resellers: 49 U.S. State News Sites from ${usd(AGENCY_PLANS[0].cents)}/month`,
    description: `Monthly plans for PR agencies on ${site.name} and the 49-state Express news network, each article on all 49 papers: Bronze ${usd(AGENCY_PLANS[0].cents)} (1 article), Silver ${usd(AGENCY_PLANS[1].cents)} (2), Gold ${usd(AGENCY_PLANS[2].cents)} (4), Platinum ${usd(AGENCY_PLANS[3].cents)} (8). Cancel any time.`,
    alternates: { canonical: `https://${site.domain}/agency-plans` },
  };
}

export default function AgencyPlans({ searchParams }: { searchParams: { paid?: string; cancelled?: string; error?: string } }) {
  const site = siteFromHeaders();
  const [a, b, c, d] = AGENCY_PLANS;
  return (
    <SpecialPage
      site={site}
      path="/agency-plans"
      h1="Press release plans for PR agencies and resellers: all 49 state news sites, white label"
      answer={`PR agencies publish their clients' press releases and sponsored stories on ${site.name} and all 49 state news sites of the Express network with a monthly plan, the same plans as media-chief.com: ${a.name} ${usd(a.cents)} a month for 1 article on all 49 papers, ${b.name} ${usd(b.cents)} for 2, ${c.name} ${usd(c.cents)} for 4 and ${d.name} ${usd(d.cents)} for 8. Each version is rewritten for its state. Paid by card, cancel any time, with your own panel and white-label reports.`}
      storiesTitle={`Recent business news on ${site.name}`}
      storiesPattern={`\\m(business|company|announces)\\M`}
      source={`${site.name} · agency plans`}
      offer={{ name: `${a.name} press release plan`, cents: a.cents, audience: "PR agencies" }}
      faqs={[
        ["Which agencies use these plans?", "PR agencies placing client announcements, web design and SEO studios adding news coverage for their clients, and marketing agencies with local clients in several states. Agencies already ordering on the network include PR firms in Las Vegas and web studios working for contractors."],
        ["How much does it cost per placement?", `${a.name} is ${usd(a.cents)} for 1 article on all 49 papers, about $2.60 a placement; ${d.name} is ${usd(d.cents)} for 8 articles, 392 placements, about $2 each.`],
        ["How fast do clients get their links?", "Each article goes live on its first paper usually within 30 minutes, and on the other 48 papers within 24 hours, with a complete PDF report of the links."],
        ["Is it white label?", "Yes. Upload your logo in your panel: the publication report, the article PDF and the monthly report carry your name and logo only, ready to forward to your client. The newspapers' names stay in the links, since that is where the article is published."],
        ["Do you accept casino and betting releases?", "Yes, for operators licensed in the state, at double rate: a casino, betting or 18+ article counts as 2 articles of your plan ($299 on all 49 papers when bought apart), and carries the line \"21+. Gambling problem? Call 1-800-GAMBLER.\""],
        ["How do we send articles?", "After payment you get a private link to your agency page. That is your agency panel: you pick the newspaper from the list of 50, paste the text, add a photo and send it. It goes live in about 30 minutes and you get the link by email, with a certificate and a delivery report. The page shows how many articles you have left this month."],
        ["Can you decline an article?", "Yes. We review every article and may decline one that breaks our rules (banned subjects, misleading or unlawful content). A declined article counts toward the monthly total and the plan is not refunded."],
        ["Where is each article published?", "On all 49 state newspapers of the network, each version rewritten for its state, so there is no duplicate content. You get every link within 24 hours and a complete PDF report."],
        ["Is there a contract?", "No. A monthly plan renews every month and you can cancel any time; it stays active until the end of the paid month. You can also pay for a year at once: you pay 9 months and get 12. That is one payment, it does not renew, and unused months are not refunded."],
        ["Do unused articles carry over?", "No, the count starts again on the 1st of every month. A few days before the month ends we email you if you still have articles left."],
        ["What is not accepted?", "Cannabis and CBD, vaping, drugs or supplements, crypto offers, payday loans, adult content and weapons. Casino content is published at the separate 18+ price."],
        ["Are links do-follow?", `Links in paid content are marked rel="sponsored", as Google requires. That keeps your clients and our sites safe from penalties.`],
      ]}
    >
      <section id="plans">
        {searchParams.paid && <p className="mb-6 rounded bg-green-50 p-4 font-semibold text-green-900">Payment received, thank you. Your plan is active; we have emailed you how to send your first release.</p>}
        {searchParams.cancelled && <p className="mb-6 rounded bg-yellow-50 p-4 text-yellow-900">Payment was cancelled; nothing was charged.</p>}
        {searchParams.error && <p className="mb-6 rounded bg-red-50 p-4 text-red-900">Please fill in your agency name and a valid email, then try again.</p>}
        <h2 className="text-[24px] font-black">Choose a plan</h2>
        <p className="mt-1 text-[18px] font-bold">Pay for the year and get 3 months free.</p>
        <p className="mt-2 text-[15.5px]"><b>Every plan includes:</b> your own agency panel · white-label PDF reports with your logo · each article as a PDF to forward · a monthly report · extra articles on all 49 papers for $149 whenever you need them.</p>
        <a href="#network" className="mt-2 inline-block text-[15px] font-semibold underline">See the 49 newspapers in the network ↓</a>
        <div className="mt-5 grid gap-3 text-[15px] sm:grid-cols-3">
          {[["🏢", "PR agencies", "Client announcements, awards and launches, with a white-label report to forward."], ["🖥️", "Web design and SEO studios", "News coverage for the businesses you build sites for, on a real state news site."], ["📣", "Marketing agencies", "Local clients in several states, one panel, one monthly invoice."]].map(([i, t, x]) => (
            <div key={t} className="rounded-2xl bg-white p-4 ring-1 ring-black/10"><b className="block text-[16px]"><span aria-hidden>{i} </span>{t}</b><span className="text-gray-700">{x}</span></div>
          ))}
        </div>
        <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {AGENCY_PLANS.map((p) => (
            <form key={p.id} method="post" action="/api/agency/checkout" className="flex flex-col border-2 border-gray-900 bg-white p-5">
              <input type="hidden" name="plan" value={p.id} />
              <b className="text-[19px]">{p.name}{p.popular && <span className="ml-2 bg-gray-900 px-2 py-0.5 align-middle text-[11px] font-black uppercase text-white">Most popular</span>}</b>
              <fieldset className="mt-3 space-y-2">
                <legend className="sr-only">How you pay</legend>
                <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-gray-300 px-3 py-2.5 has-[:checked]:border-gray-900 has-[:checked]:bg-[#fff6e3]"><input type="radio" name="term" value="month" defaultChecked className="h-5 w-5 shrink-0" /><span><b className="block text-[24px] leading-tight">{usd(p.cents)}</b><span className="text-[15px]">a month</span></span></label>
                <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-gray-300 px-3 py-2.5 has-[:checked]:border-gray-900 has-[:checked]:bg-[#fff6e3]"><input type="radio" name="term" value="year" className="h-5 w-5 shrink-0" /><span><b className="block text-[24px] leading-tight">{usdYear(p.cents)}</b><span className="text-[15px]">a year, 3 months free</span></span></label>
              </fieldset>
              <ul className="mt-3 flex-1 space-y-1.5 text-[15px]">{p.points.map((x) => <li key={x}>✅ {x}</li>)}</ul>
              <label className="mt-4 text-[13px] font-semibold">Agency name<input name="agency" required maxLength={120} className="mt-1 block w-full border border-gray-400 px-3 py-2 text-[15px] font-normal" /></label>
              <label className="mt-2 text-[13px] font-semibold">Email<input name="email" type="email" required maxLength={200} className="mt-1 block w-full border border-gray-400 px-3 py-2 text-[15px] font-normal" /></label>
              <button className="mt-4 px-4 py-3 text-[15px] font-black text-white" style={{ background: site.accent || "#b91c1c" }}>Start {p.name} ›</button>
            </form>
          ))}
        </div>
        <PublishedWithUs title="Recently published for agencies and brands" />
        <div id="network" className="mt-8 scroll-mt-24">
          <h2 className="text-[22px] font-black">The 49 state news sites you can choose from</h2>
          <p className="mt-1 text-[15px] text-gray-700">Every article of a plan is published on all of these papers, each version rewritten for its state.</p>
          <ul className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1.5 text-[15px] sm:grid-cols-2 md:grid-cols-3">
            {Object.values(sites).sort((x, y) => x.state.localeCompare(y.state)).map((x) => (
              <li key={x.slug}><b>{x.state}</b>: <a href={`https://${x.domain}`} className="underline">{x.name}</a> <span className="text-gray-500">({x.domain})</span></li>
            ))}
          </ul>
        </div>
        <p className="mt-4 text-[14px] text-gray-600">Secure card payment by Stripe. Monthly plans renew every month, cancel any time. Yearly plans: {YEAR_RULE.charAt(0).toLowerCase() + YEAR_RULE.slice(1)}</p>
        <p className="mt-6 text-[15px]">Just one release? <a href="/press-release" className="font-semibold underline">Press release, $49</a> · <a href="/sponsored-posts" className="font-semibold underline">Sponsored post</a> · <a href="/all-50-states" className="font-semibold underline">All 49 states, $149</a></p>
      </section>
    </SpecialPage>
  );
}
