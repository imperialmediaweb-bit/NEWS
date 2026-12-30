import "../deals/deals.css";
import "../worth-it/worth-it.css";
import "../coupons/coupons.css";
import "./squad.css";
import type { Metadata } from "next";
import DealsNav from "@/components/deals/DealsNav";
import Rise from "@/components/deals/Rise";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";
import { dealsFor } from "@/lib/deals";
import { liveCards } from "@/lib/deals/cards";
import { dealsTheme } from "@/lib/deals/theme";
import { citiesOf } from "@/lib/local-data";
import { siteFromHeaders } from "@/lib/topic-page";
import { POINTS, topSnippers } from "@/lib/squad";
import Coupons from "../worth-it/Coupons";
import { Board, MyCoupons } from "./Board";
import CouponForm from "./CouponForm";

/** /snip-squad, on every paper: readers bring coupons, editors check them, the board shows who brought the ones that work. */
export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const site = siteFromHeaders(), url = `https://${site.domain}/snip-squad`, title = `Snip Squad: ${site.state} Readers Who Bring Real Coupons`, description = `Found a coupon that works? Send it with proof. ${site.name} checks it before it shows, and your name goes on the ${site.state} board.`;
  return { title: { absolute: title }, description, alternates: { canonical: url }, ...(dealsFor(site.slug) ? {} : { robots: { index: false, follow: true } }), openGraph: { title, description, url, images: [{ url: `https://${site.domain}/api/coupons-card`, width: 1200, height: 630 }] } };
}

const RULES: Array<[string, string]> = [
  ["What counts as proof?", "The link to the page on the store’s own website, or a photo of a printed coupon. A link to a coupon site or a social media post is not enough."],
  ["Which coupons do you turn down?", "Codes made for one person, codes that were for staff, coupons someone sells, and anything we cannot confirm with the store. A few stores send us their codes themselves, and we take those only from the store."],
  ["What happens to a fake?", "It never shows. The account behind it is closed and everything it brought comes down. If three readers say a live coupon does not work, it comes off until an editor looks again."],
  ["How do the points work?", `${POINTS.live} points when your coupon goes live, and ${POINTS.vote} more for each reader who says it worked, up to ${POINTS.votesMax} for one coupon.`],
  ["Is there a prize?", "No. The board is for the name and the thanks. We do not pay for coupons, and you never pay us."],
  ["Who sees my email?", "Only our editors. We use it to confirm the coupon came from you. The board shows the name you choose."],
];

export default async function SnipSquad() {
  const site = siteFromHeaders(), [here, all, { cards, paid }] = await Promise.all([topSnippers(site.slug).catch(() => []), topSnippers(null).catch(() => []), liveCards(site)]), found = cards.filter((c) => c.by?.startsWith("Brought by"));
  return (
    <>
      <DealsNav site={site} on="snip-squad" />
      <main className="fd noskim" style={dealsTheme(site)}>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: RULES.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }).replace(/</g, "\\u003c") }} />
        <section className="fd-hero sq-hero"><div className="fd-w">
          <div>
            <h1><Rise text="Found a coupon that works? Bring it in" /></h1>
            <p>You are the Snip Squad: {site.state} readers who share real coupons with everyone else.</p>
            <ol className="sq-how"><li>Send the coupon with proof.</li><li>Our editors check it with the store’s own page.</li><li>It goes live with your name on it.</li></ol>
          </div>
          <CouponForm kind="reader" state={site.state} cities={citiesOf(site.state).map(([n]) => n)} />
        </div></section>
        <MyCoupons />
        <section id="board" className="fd-w">
          <h2>The {site.state} board</h2>
          <p className="fd-sub">{POINTS.live} points for a coupon that goes live, {POINTS.vote} more each time it works for a reader.</p>
          <Board state={site.state} here={here} all={all} />
        </section>
        <section id="found" className="fd-w">
          <h2>Brought in by readers</h2>
          {found.length ? <><p className="fd-sub">Checked by our editors. Tell us if one works for you.{paid && ` Some links are affiliate links: ${site.name} may earn a commission if you buy through them, at no extra cost to you.`}</p><Coupons cards={found} /></> : <p className="fd-none"><b>No reader coupon is live yet.</b> The first one here could be yours. <a href="#bring">Bring a coupon</a></p>}
          <p className="fd-own"><b>Is the coupon yours to give?</b> Local businesses and online stores post their own. <a href="/directory/deal">Post a coupon</a></p>
        </section>
        <section id="rules" className="fd-w fd-faq"><h2>The rules, in short</h2>{RULES.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
      </main>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
