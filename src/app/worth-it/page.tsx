import type { Metadata } from "next";
import "../deals/deals.css";
import "./worth-it.css";
import "../coupons/coupons.css";
import Rise from "@/components/deals/Rise";
import DealsNav from "@/components/deals/DealsNav";
import { Signup } from "@/components/deals/Fx";
import Footer from "@/components/Footer";
import Checker from "./Checker";
import Game from "./Game";
import Coupons, { Today, Wish } from "./Coupons";
import { generateContent } from "@/data/generate-content";
import { siteFromHeaders } from "@/lib/topic-page";
import { dealsTheme } from "@/lib/deals/theme";
import { TZ } from "@/config/timezones";
import { dealsFor, usd } from "@/lib/deals";
import { questions } from "@/lib/deals/game";
import { getGasPrices } from "@/lib/local-data";
import { WISH, wishes } from "@/lib/cj";
import { liveCards } from "@/lib/deals/cards";
import { PRODUCTS } from "@/lib/paid";

/** /worth-it, on every paper: which offer costs less, five questions a day, live coupons with readers' votes. */
export const dynamic = "force-dynamic";
const TITLE = "Is This Deal Worth It? Discount Calculator and Coupons";

export async function generateMetadata(): Promise<Metadata> {
  const site = siteFromHeaders(), url = `https://${site.domain}/worth-it`, img = { url: `https://${site.domain}/api/coupons-card?p=worth-it`, width: 1200, height: 630 };
  const description = "Buy 2, get 1 free or 30% off? Type two offers and see which costs less. Plus five deal questions a day and coupons readers have tried.";
  // the same tool on 49 papers: search engines get one copy, on the paper that has the checked deals page
  return { title: { absolute: TITLE }, description, alternates: { canonical: url }, ...(dealsFor(site.slug) ? {} : { robots: { index: false, follow: true } }), openGraph: { title: TITLE, description, url, images: [img] }, twitter: { card: "summary_large_image", title: TITLE, description, images: [img] } };
}

const TABLE: Array<[string, string, string]> = [
  ["Buy 1, get 1 free", "2", "50%"], ["Buy 2, get 1 free", "3", "33.3%"], ["Buy 3, get 1 free", "4", "25%"], ["Buy 1, get 1 half off", "2", "25%"],
  ["30% off, then an extra 20%", "Any", "44%"], ["40% off, then an extra 10%", "Any", "46%"], ["$20 off $100", "Any", "20% at $100, less above it"],
];

export default async function WorthIt() {
  const site = siteFromHeaders(), d = dealsFor(site.slug), url = `https://${site.domain}/worth-it`;
  const date = new Date().toLocaleDateString("en-CA", { timeZone: TZ[site.state] || "America/New_York" });
  const [gas, { cards, ride, paid }, votes] = await Promise.all([
    getGasPrices(site.state).catch(() => null), liveCards(site), wishes(site.slug).catch(() => ({} as Record<string, number>)),
  ]);
  const reg = gas?.grades.find((g) => /regular/i.test(g.grade))?.price || null, price = reg ? Math.round(reg * 100) / 100 : null;
  const qs = questions({ site: site.slug, state: site.state, date, gas: gas?.isRegion ? null : price, deals: d });
  const today = cards.length ? cards[Math.floor(Date.parse(date) / 86400000) % cards.length] : null;
  const faqs: Array<[string, string]> = [
    ["Is buy 2, get 1 free better than 30% off?", "Yes, when you need three. One free item in three is 33.3% off. If you need only two, 30% off is better, because you pay for two items either way."],
    ["Is 30% off plus an extra 20% the same as 50% off?", "No. The second discount applies to the reduced price. A $100 item goes to $70, then to $56, so the real discount is 44%."],
    ["Is buy one, get one half off a good deal?", "It is 25% off when you buy two. A plain 30% sale costs less."],
    ["Is it worth adding an item to get free shipping?", "Only if you need the item, or if it costs less than the shipping. Paying $6.99 for shipping is cheaper than adding a $15 item you will not use."],
    ["Is it worth driving to a cheaper gas station?", `Multiply the price difference by your gallons, then take off the gas for the extra miles. ${price && !gas?.isRegion ? `With regular at ${usd(price)} in ${site.state}, ten extra miles in a car that gets 25 miles per gallon cost ${usd(Math.round((10 / 25) * price * 100) / 100)}.` : "Ten extra miles in a car that gets 25 miles per gallon burn 0.4 gallons."}`],
  ];
  const data = [
    { "@context": "https://schema.org", "@type": "WebApplication", name: "Is this deal worth it?", url, applicationCategory: "FinanceApplication", operatingSystem: "Any", offers: { "@type": "Offer", price: 0, priceCurrency: "USD" }, publisher: { "@type": "NewsMediaOrganization", name: site.name, url: `https://${site.domain}` } },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["Home", `https://${site.domain}`], ["Is this deal worth it?", url]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) },
  ];
  return (
    <>
      <DealsNav site={site} on="worth-it" />
      <main className="fd noskim" style={dealsTheme(site)}>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
        <section className="wi-hero"><div className="fd-w">
          <h1><Rise text="Is this deal worth it?" /></h1>
          <p>Five deals a day. Tap the one that costs less and watch the scale.</p>
          <Game qs={qs} date={date} paper={site.name} url={url} tz={TZ[site.state] || "America/New_York"} />
          <small>New questions every morning. Store prices are examples{price && !gas?.isRegion ? `; the gas price is this week’s ${site.state} average from the U.S. Energy Information Administration` : ""}.{paid && ` Some links are affiliate links: ${site.name} may earn a commission if you buy through them, at no extra cost to you.`}</small>
        </div></section>

        <section id="check" className="fd-w"><div className="cp-calc">
          <div><h2>Check your own deal</h2><p className="fd-sub">Buy 2, get 1 free beats 30% off when you need three. Type your two offers and see which one costs less.</p></div>
          <Checker />
        </div></section>

        <section id="coupons" className="fd-w">
          <h2>Coupons live now</h2>
          {today ? <><p className="fd-sub">Pick what is on your list. Readers say which codes worked.</p>{cards.length > 1 && <Today c={today} />}<Coupons cards={cards} foil={cards.length > 1 ? today.id : undefined} /></>
            : <p className="fd-none"><b>No coupon is running today.</b> We show only codes that come from the store itself, so this list can be empty. Tell us below which store you want.</p>}
          {ride && <p className="fd-own"><b>Need a ride to the airport?</b> Carmel runs cars and minivans in New York, New Jersey, Connecticut and Pennsylvania. <a href={ride} rel="sponsored nofollow noopener" target="_blank" data-track="partner_offer">See Carmel’s prices</a> (affiliate link)</p>}
          <p className="fd-own"><b>Own a business?</b> Your first coupon, with a code from us, is free. A second one, or one with your own code, is {usd(PRODUCTS.deal.cents / 100)} for up to 30 days. <a href="/directory/deal">Post a coupon</a></p>
        </section>

        <section id="ask" className="fd-w">
          <h2>Which store should we ask for coupons?</h2>
          <p className="fd-sub">Tap a store. We ask the most wanted ones first. We have no agreement with a store until its coupons appear above.</p>
          <Wish stores={WISH} votes={votes} />
        </section>

        <Signup title="Get tomorrow’s five deals" text={`The ${site.name} morning email brings the day’s ${site.state} news and a link to the new coupon and game.`} />

        <section id="table" className="fd-w">
          <h2>What each offer really takes off</h2>
          <div className="fd-table"><table>
            <thead><tr><th scope="col">Offer</th><th scope="col">Items you buy</th><th scope="col">Real discount</th></tr></thead>
            <tbody>{TABLE.map(([a, b, c]) => <tr key={a}><th scope="row">{a}</th><td data-l="Items you buy">{b}</td><td data-l="Real discount">{c}</td></tr>)}</tbody>
          </table></div>
        </section>

        <section id="questions" className="fd-w fd-faq">
          <h2>Questions people ask</h2>
          {faqs.map(([q, a], i) => <details key={q} open={i === 0}><summary>{q}</summary><p>{a}</p></details>)}
          {d && <p className="fd-src">Buying tickets? See <a href="/deals">{d.title}</a>.</p>}
        </section>
      </main>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
