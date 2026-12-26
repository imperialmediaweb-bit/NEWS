import { usdYear, yearCents } from "@/lib/yearly";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "../../guide.css";
import pool from "@/lib/db";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";
import { siteFromHeaders } from "@/lib/topic-page";
import { mockupOf, shade } from "@/config/design-cfg";
import { guideFor } from "@/lib/city-guides";
import { ensurePaidTable, PRODUCTS } from "@/lib/paid";
import { guideStops, MAX_STOPS, sponsorTaken } from "@/lib/guide-ads";
import AdForm, { CancelSponsor } from "@/components/city-guide/AdForm";

/** Buy a spot in the city guide. After payment (?order=) it shows the order and, for the sponsor, the cancel button. */
export const dynamic = "force-dynamic";
const load = (city: string) => { const site = siteFromHeaders(); return { site, g: guideFor(site.slug, city) }; };
const usd = (c: number) => `$${(c / 100).toFixed(0)}`;

export async function generateMetadata({ params, searchParams }: { params: { city: string }; searchParams: { order?: string; spot?: string } }): Promise<Metadata> {
  const { site, g } = load(params.city);
  if (!g) return {};
  return {
    title: { absolute: `Advertise in the ${g.name} Express Guide, from ${usd(PRODUCTS.guide_banner_3.cents)}` },
    description: `Put your business in front of people planning a visit to ${g.name}: guide sponsor ${usd(PRODUCTS.guide_sponsor.cents)} a month, banners ${usd(PRODUCTS.guide_banner_3.cents)} for 3 days or ${usd(PRODUCTS.guide_banner_7.cents)} for 7 days.`,
    alternates: { canonical: `https://${site.domain}/guide/${g.slug}/advertise` },
    robots: searchParams.order ? { index: false, follow: false } : undefined,
  };
}

export default async function GuideAdsPage({ params, searchParams }: { params: { city: string }; searchParams: { order?: string; spot?: string } }) {
  const { site, g } = load(params.city);
  if (!g?.published) notFound();
  const m = mockupOf(site.slug), ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  await ensurePaidTable();
  const session = typeof searchParams.order === "string" ? searchParams.order : "";
  const { rows } = session ? await pool.query<{ product: string; cents: number; status: string; business: string; until: string | null }>(
    `SELECT product, cents, status, business, to_char(paid_at + CASE product WHEN 'guide_banner_3' THEN interval '3 days' ELSE interval '7 days' END, 'FMMonth FMDD') AS until
       FROM paid_orders WHERE stripe_session = $1 AND product LIKE 'guide\\_%' AND site_slug = $2 AND listing_category = $3`, [session, site.slug, g.slug]) : { rows: [] };
  const order = rows[0], isStop = order?.product === "guide_stop", isCasino = order?.product === "guide_casino", byYear = !!order && order.cents === yearCents(PRODUCTS[order.product as keyof typeof PRODUCTS]?.cents || 0), monthly = !byYear && (isStop || isCasino || order?.product === "guide_sponsor");
  const taken = !!(await sponsorTaken(site.slug, g.slug)), stopsFull = !!g.landmarks && (await guideStops(site.slug, g.slug)).length >= MAX_STOPS;
  return (
    <div className="cg" style={{ "--ink": ink, "--acc": acc, "--acc-dark": shade(acc, 0.24) } as React.CSSProperties}>
      <header className="cg-top"><div>
        <div className="cg-brand"><a href={`/guide/${g.slug}`} style={{ textDecoration: "none" }}><b>{g.name} Express Guide</b></a><span className="cg-by">by <a href="/">{site.name}</a></span></div>
        <nav className="cg-menu" aria-label="Guide"><a href={`/guide/${g.slug}`}>Back to the guide</a></nav>
      </div></header>
      {site.slug === "florida-express" && <p className="cg-aff">Some links in this guide are affiliate links. We may earn a commission if you buy or book.</p>}
      <main className="cg-wrap" style={{ paddingBottom: 72 }}>
        {order ? (
          <section style={{ maxWidth: 720 }}>
            <h1 style={{ fontSize: "clamp(32px,4.6vw,52px)" }}>{order.status === "awaiting_payment" ? "Your payment is being confirmed" : isCasino && order.status === "paid" ? "Payment received, waiting for approval" : order.status === "paid" || order.status === "published" ? `${order.business} is in the guide` : order.status === "past_due" ? "Your last payment didn't go through" : "This order has ended"}</h1>
            <p className="cg-lead">{order.status === "awaiting_payment" ? "Refresh this page in a minute." : isCasino && order.status === "paid" ? "Thank you. An editor checks every casino ad before it goes live. If we decline it, we refund you in full." : order.status === "paid" || order.status === "published" ? `Thank you. Your ${isStop ? "stop and coupon appear" : "ad appears"} within about 10 minutes${monthly ? ` and ${isStop ? "stay" : "stays"} while you subscribe` : ` and runs until ${order.until}`}.` : order.status === "past_due" ? "The ad is paused. It comes back as soon as Stripe collects the payment." : "Nothing more will be charged for it."}</p>
            <p style={{ marginTop: 20 }}><a href={`/guide/${g.slug}`}><b>See the guide</b></a></p>
            {isStop && order.status === "paid" && <p style={{ marginTop: 14 }}>Tell your staff: a visitor shows the coupon on their phone, on the <a href={`/guide/${g.slug}/explore#partners`}>coin hunt page</a>.</p>}
            {monthly && ["paid", "published", "past_due"].includes(order.status) && <div className="cg-partner"><p style={{ marginBottom: 12 }}>Save the address of this page. It is where you can stop the monthly renewal.</p><CancelSponsor session={session} /></div>}
          </section>
        ) : (
          <>
            <h1 style={{ fontSize: "clamp(34px,5vw,58px)" }}>Be seen by people planning {g.name}</h1>
            <p className="cg-lead">The guide helps visitors and locals choose what to do, where to eat and where to stay. Your ad is labelled Sponsored and links straight to your website. It goes live as soon as you pay; casino ads wait for our approval.</p>
            <AdForm city={g.slug} guide={g.name} first={searchParams.spot} spots={[
              { id: "sponsor", name: "Guide sponsor", price: usd(PRODUCTS.guide_sponsor.cents), per: "a month", year: usdYear(PRODUCTS.guide_sponsor.cents), text: "Only one. Right under the trip planner and next to the AI assistant.", taken },
              ...(g.landmarks ? [{ id: "stop", name: "Coin hunt stop", price: usd(PRODUCTS.guide_stop.cents), per: "a month", year: usdYear(PRODUCTS.guide_stop.cents), text: "Your business is on the hunt. People who come in get your coin and your coupon.", taken: stopsFull }] : []),
              { id: "casino", name: "Casino sponsor", price: usd(PRODUCTS.guide_casino.cents), per: "a month", year: usdYear(PRODUCTS.guide_casino.cents), text: "The sponsor spot, for a licensed casino near the city. No online casinos. Labelled 21+, and not shown on the coin hunt.", taken },
              { id: "7", name: "Banner, 7 days", price: usd(PRODUCTS.guide_banner_7.cents), per: "once", text: "Inside the guide, in rotation with other banners.", taken: false },
              { id: "3", name: "Banner, 3 days", price: usd(PRODUCTS.guide_banner_3.cents), per: "once", text: "The same spots, for a weekend or an event.", taken: false },
            ]} />
          </>
        )}
      </main>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </div>
  );
}
