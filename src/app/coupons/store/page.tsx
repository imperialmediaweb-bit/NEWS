import "../../deals/deals.css";
import "../../worth-it/worth-it.css";
import "../coupons.css";
import "../../snip-squad/squad.css";
import type { Metadata } from "next";
import DealsNav from "@/components/deals/DealsNav";
import Rise from "@/components/deals/Rise";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";
import { dealsTheme } from "@/lib/deals/theme";
import { siteFromHeaders } from "@/lib/topic-page";
import { STORE_CENTS } from "@/lib/squad";
import CouponForm from "../../snip-squad/CouponForm";

/** /coupons/store: an online store posts its own coupon, for all papers or this state. The first is free. */
export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const site = siteFromHeaders();
  return { title: { absolute: `Post Your Online Store’s Coupon on ${site.name}` }, description: "Your store’s first coupon is free. An editor checks it before it shows.", alternates: { canonical: `https://${site.domain}/coupons/store` }, robots: { index: false, follow: true } };
}

export default function StorePage({ searchParams }: { searchParams: { sent?: string; cancelled?: string } }) {
  const site = siteFromHeaders(), price = `$${(STORE_CENTS / 100).toFixed(0)}`;
  return (
    <>
      <DealsNav site={site} on="post" />
      <main className="fd noskim" style={dealsTheme(site)}>
        <section className="fd-hero sq-hero"><div className="fd-w">
          <div>
            <h1><Rise text="Your store’s coupon, in front of readers" /></h1>
            {searchParams.sent && <p className="sq-note" role="status"><b>Thank you, we have it.</b> An editor checks it now. It shows on the coupon pages once it is approved.</p>}
            {searchParams.cancelled && <p className="sq-note" role="status"><b>Payment cancelled.</b> Nothing was charged.</p>}
            <ul className="sq-how plain">
              <li><b>The first coupon is free.</b> After that, {price} for each one, for up to 30 days.</li>
              <li><b>All of America or {site.state} only.</b> You choose, for the same price.</li>
              <li><b>An editor checks every coupon.</b> If we turn down one you paid for, you get your money back.</li>
              <li><b>Use an email at your store’s address,</b> so readers know it came from you.</li>
            </ul>
            <p className="sq-alt">A shop with a street address in {site.state}? <a href="/directory/deal">Post it from your free page</a> in the Business Guide.</p>
          </div>
          <CouponForm kind="store" state={site.state} cities={[]} />
        </div></section>
      </main>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
