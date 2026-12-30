import type { Metadata } from "next";
import "../deals/deals.css";
import "../worth-it/worth-it.css";
import "./coupons.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Checker from "../worth-it/Checker";
import Coupons, { Today, Wish } from "../worth-it/Coupons";
import { FakeCheck, RealOrFake, YearRound } from "./Tools";
import { generateContent } from "@/data/generate-content";
import { siteFromHeaders } from "@/lib/topic-page";
import { mockupOf } from "@/config/design-cfg";
import { dealsFor, usd } from "@/lib/deals";
import { liveCards } from "@/lib/deals/cards";
import { FAKES } from "@/lib/deals/fake";
import { CHECKED, FREE_DAYS } from "@/lib/deals/yearround";
import { WISH, wishes } from "@/lib/cj";
import { PRODUCTS } from "@/lib/paid";

/** /coupons, on every paper: the fake-coupon check, coupons live now, discounts that run all year, fakes the companies confirmed. */
export const dynamic = "force-dynamic";
const TITLE = "Fake Coupon Check, Live Coupons and Year-Round Discounts";
const long = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

export async function generateMetadata(): Promise<Metadata> {
  const site = siteFromHeaders(), url = `https://${site.domain}/coupons`;
  const description = "Paste a coupon from Facebook or a text and see its warning signs. Plus coupons live now, discounts that run all year and offers that companies called fake.";
  // mostly the same on 49 papers: search engines get one copy, until a state has enough of its own
  return { title: { absolute: TITLE }, description, alternates: { canonical: url }, ...(dealsFor(site.slug) ? {} : { robots: { index: false, follow: true } }), openGraph: { title: TITLE, description, url }, twitter: { card: "summary_large_image", title: TITLE, description } };
}

const FAQS: Array<[string, string]> = [
  ["How can I tell if a coupon is fake?", "Look for the same offer on the store’s own site or app. Be careful if the message asks you to share it, pay a fee, answer a survey or give card details, or if its link is not the store’s own address."],
  ["Is the $75 Costco coupon on Facebook real?", "No. Costco called it a scam in November 2018 and again in November 2019, and said it was not giving away $75 coupons."],
  ["Is it illegal to use a counterfeit coupon?", "It can be a crime. In June 2026 the Coupon Information Corporation reported that five buyers of counterfeit coupons had been sentenced to between 6 and 41 months in prison and ordered to pay restitution."],
  ["Why does a coupon code not work?", "Common reasons are an end date that has passed, a minimum purchase, brands that are left out, or a code meant for new customers only. Some codes passed around online never came from the store at all."],
];

export default async function CouponsPage() {
  const site = siteFromHeaders(), d = dealsFor(site.slug), m = mockupOf(site.slug), url = `https://${site.domain}/coupons`;
  const date = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const [{ cards, ride, stores, paid }, votes] = await Promise.all([liveCards(site), wishes(site.slug).catch(() => ({} as Record<string, number>))]);
  const today = cards.length ? cards[Math.floor(Date.parse(date) / 86400000) % cards.length] : null, free = FREE_DAYS.filter((x) => x >= date);
  const data = [
    { "@context": "https://schema.org", "@type": "WebApplication", name: "Fake coupon check", url, applicationCategory: "FinanceApplication", operatingSystem: "Any", offers: { "@type": "Offer", price: 0, priceCurrency: "USD" }, publisher: { "@type": "NewsMediaOrganization", name: site.name, url: `https://${site.domain}` } },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQS.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["Home", `https://${site.domain}`], ["Deals and coupons", url]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) },
  ];
  return (
    <>
      <Header site={site} />
      <main className="fd noskim" style={{ "--ink": m?.ink || "#14213d", "--acc": m?.acc || site.accent || "#b91c1c" } as React.CSSProperties}>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
        <section className="fd-hero"><div className="fd-w">
          <div>
            <h1>Deals &amp; Coupons</h1>
            <p>Coupons that come from the store itself, discounts that run all year, and a quick check for the offer you saw on Facebook or got by text.</p>
            {(paid || stores.length > 0) && <small>Some links are affiliate links: {site.name} may earn a commission if you buy through them, at no extra cost to you.</small>}
          </div>
          <FakeCheck />
        </div></section>
        <nav className="fd-w fd-jump" aria-label="On this page"><a href="#live">Coupons live now</a><a href="#play">Real or fake?</a><a href="#year">Discounts all year</a><a href="#fakes">Confirmed fakes</a><a href="#compare">Compare two offers</a></nav>

        <section id="live" className="fd-w">
          <h2>Coupons live now</h2>
          {today ? <><p className="fd-sub">Pick what is on your list. Readers say which codes worked.</p>{cards.length > 1 && <Today c={today} />}<Coupons cards={cards} /></>
            : <p className="fd-none"><b>No store coupon is running today.</b> We show only codes the store gave us, so this list can be empty. The discounts below work all year.</p>}
          {ride && <p className="fd-own"><b>Need a ride to the airport?</b> Carmel runs cars and minivans in New York, New Jersey, Connecticut and Pennsylvania. <a href={ride} rel="sponsored nofollow noopener" target="_blank" data-track="partner_offer">See Carmel’s prices</a> (affiliate link)</p>}
          {d && <p className="fd-own"><b>Buying tickets?</b> <a href="/deals">{d.title}</a> compares gate, online and pass prices.</p>}
        </section>

        {stores.length > 0 && <section id="stores" className="fd-w">
          <h2>Partner stores</h2>
          <p className="fd-sub">These stores accepted {site.name} as a partner. The links are affiliate links: we may earn a commission, and you pay the same price. A code shows above when a store sends us one.</p>
          <ul className="cp-stores">{stores.map((x) => <li key={x.name}><a href={x.href} target="_blank" rel="sponsored nofollow noopener" data-track="partner_offer">{x.name}</a><p>{x.what}</p><small>{x.group}</small></li>)}</ul>
        </section>}

        <section id="play" className="fd-w">
          <h2>Real or fake? Five offers to judge</h2>
          <p className="fd-sub">The real ones are on the company’s own page. The fake ones were called fake by the company or a fact-checker. A different set every day.</p>
          <RealOrFake date={date} />
        </section>

        <section id="year" className="fd-w">
          <h2>Discounts that run all year</h2>
          <p className="fd-sub">Who are you shopping as? We read each one on the company’s or agency’s own page on {long(CHECKED)}. We earn nothing from these links.</p>
          <YearRound />
          {free.length > 0 && <p className="fd-none"><b>Free national park days:</b> {free.map(long).join("; ")}. Entrance is free for U.S. citizens and permanent residents. Source: <a href="https://www.nps.gov/planyourvisit/passes.htm" target="_blank" rel="nofollow noopener">National Park Service</a>.</p>}
        </section>

        <section id="fakes" className="fd-w">
          <h2>Coupons and giveaways confirmed as fake</h2>
          <p className="fd-sub">An offer gets on this list only when the company or a fact-checker said so. The same fakes come back with new dates and new links.</p>
          <ul className="cp-fakes">{FAKES.map((f) => <li key={f.who}><div><h3>{f.who}</h3><span>{f.when}</span></div><div><span className="no">{f.what}</span><p>{f.said} <a href={f.href} target="_blank" rel="nofollow noopener">Source: {f.src}</a></p></div></li>)}</ul>
          <h3 style={{ marginTop: 30 }}>If you already tapped the link</h3>
          <ol className="cp-steps">
            <li>Gave a card number? Call the bank at the number on the back of the card.</li>
            <li>Typed a password? Change it, and change it everywhere else you use it.</li>
            <li>Shared the post? Delete it and tell the people who saw it.</li>
            <li>Report it at <a href="https://reportfraud.ftc.gov/" target="_blank" rel="nofollow noopener">ReportFraud.ftc.gov</a> and in the <a href="https://www.bbb.org/scamtracker" target="_blank" rel="nofollow noopener">BBB Scam Tracker</a>.</li>
          </ol>
          <p className="fd-sub">People reported losing more than $95 million in 2025 to scams that began with an order after a social media ad, <a href="https://consumer.ftc.gov/consumer-alerts/2026/08/are-ads-social-media-vetted-or-checked-scams-heres-what-know" target="_blank" rel="nofollow noopener">according to the Federal Trade Commission</a>.</p>
        </section>

        <section id="compare" className="fd-w"><div className="cp-calc">
          <div><h2>Which offer costs less?</h2><p className="fd-sub">Buy 2, get 1 free beats 30% off when you need three. Type your two offers and see.</p><p className="fd-sub"><a href="/worth-it">Play five deals a day</a> and see what each kind of sale really takes off.</p></div>
          <Checker />
        </div></section>

        <section id="ask" className="fd-w">
          <h2>Which store should we ask for coupons?</h2>
          <p className="fd-sub">Tap a store. We ask the most wanted ones first. We have no agreement with a store until its coupons appear above.</p>
          <Wish stores={WISH} votes={votes} />
          <p className="fd-own"><b>Own a business?</b> Your first coupon, with a code from us, is free. A second one, or one with your own code, is {usd(PRODUCTS.deal.cents / 100)} for up to 30 days. <a href="/directory/deal">Post a coupon</a></p>
        </section>

        <section id="questions" className="fd-w fd-faq">
          <h2>Questions people ask</h2>
          {FAQS.map(([q, a], i) => <details key={q} open={i === 0}><summary>{q}</summary><p>{a}</p></details>)}
          <p className="fd-src">Prison terms: <a href="https://couponinformationcenter.com/wp-content/uploads/2026/06/CIC-News-Release-06162026.pdf" target="_blank" rel="nofollow noopener">Coupon Information Corporation, June 16, 2026</a>. The check looks for common warning signs in the text. It cannot tell you that a coupon is real.</p>
        </section>
      </main>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
