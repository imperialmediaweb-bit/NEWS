import { SPOT_PACKS } from "@/lib/spotlight-packs";
import DirectoryNav from "@/components/directory/DirectoryNav";
import type { Metadata } from "next";
import { siteFromHeaders } from "@/lib/topic-page";
import { PRODUCTS } from "@/lib/paid";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";

/** Directory terms: where the listings come from, removal and corrections, Business Spotlight, reviews. */
export async function generateMetadata(): Promise<Metadata> {
  const site = siteFromHeaders();
  return { title: `Business Directory Terms & Data Sources | ${site.name}`, alternates: { canonical: `https://${site.domain}/directory/terms` } };
}

export default function DirectoryTerms() {
  const site = siteFromHeaders();
  const usd = (c: number) => `$${(c / 100).toFixed(0)}`;
  const H = ({ children }: { children: React.ReactNode }) => <h2 className="mt-9 text-[22px] font-black">{children}</h2>;
  const P = ({ children }: { children: React.ReactNode }) => <p className="mt-3 text-[16.5px] leading-relaxed text-gray-800">{children}</p>;
  return (
    <>
      <DirectoryNav site={site} />
      <main className="mx-auto max-w-[820px] px-4 py-10">
        <h1 className="text-[32px] font-black leading-tight md:text-[44px]">Business directory: terms and data sources</h1>
        <p className="mt-2 text-[14px] text-gray-500">Applies to the {site.name} business directory at {site.domain}/directory. Last updated {new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" })}.</p>

        <H>1. Where the listings come from</H>
        <P>Listings in the directory come from three places:</P>
        <ul className="mt-2 list-disc space-y-1.5 pl-6 text-[16.5px] text-gray-800">
          <li><b>OpenStreetMap.</b> Many basic listings (business name, category, address, phone, website, opening hours) come from <a href="https://www.openstreetmap.org/copyright" className="underline" rel="noopener" target="_blank">OpenStreetMap</a>, a public map built by volunteers. That data is © OpenStreetMap contributors and is available under the <a href="https://opendatacommons.org/licenses/odbl/" className="underline" rel="noopener" target="_blank">Open Database License (ODbL)</a>. We credit OpenStreetMap on every directory page.</li>
          <li><b>Business owners</b>, who add, claim or correct their own listing.</li>
          <li><b>Readers</b>, who write reviews after confirming their email address.</li>
        </ul>
        <P>We do not copy listings, photos or reviews from Google, Yelp or any other website.</P>
        <P><b>Open data.</b> As the ODbL requires, the directory data we derived from OpenStreetMap is available under the same license. To receive a copy, write to us through the <a href="/contact" className="underline">contact page</a>.</P>

        <H>2. Accuracy</H>
        <P>Business details change, and data from public sources can be out of date. We show listings as information, not as a recommendation. Before you hire a business or visit it, confirm the details with the business. A listing does not mean that {site.name} endorses, has checked or works with that business.</P>

        <H>3. Corrections and removal (always free)</H>
        <P>If you own or manage a business that is listed, you can:</P>
        <ul className="mt-2 list-disc space-y-1.5 pl-6 text-[16.5px] text-gray-800">
          <li><b>Correct it</b> for free: use &quot;Claim this listing&quot; on the business page.</li>
          <li><b>Remove it</b> for free: use &quot;Remove this listing&quot; on the business page. We remove listings within one business day of the request.</li>
        </ul>
        <P>Anyone can report a mistake with &quot;Report a change&quot;. If a business is removed, its reader reviews are no longer shown.</P>

        <H>4. Free listings</H>
        <P>Owners can add a business for free: one free page per business. Pages for other locations and towns are paid (see &ldquo;More towns&rdquo; below). Our staff checks every new listing and every claim before it goes live. We can refuse or remove listings that are false, misleading or outside these terms.</P>

        <H>5. Business Spotlight (paid)</H>
        <ul className="mt-2 list-disc space-y-1.5 pl-6 text-[16.5px] text-gray-800">
          <li><b>Business Spotlight, {usd(PRODUCTS.spotlight.cents)}</b>, one-time payment: for 12 months, the business appears at the top of its town and category lists, with a &quot;Featured&quot; label, photo and website link, and a badge for its own website. It includes one profile article on {site.name}.</li>
          <li><b>Spotlight + Homepage, {usd(PRODUCTS.spotlight_home.cents)}</b>, one-time payment: everything in Business Spotlight, plus 7 days in the featured spot on the {site.name} homepage.</li>
          <li><b>More towns</b>, one-time payment: $19 for one town, $75 for five, $120 for ten. A business with a free page gets a page for each other location, or in other towns it serves, for 12 months. These pages are labelled &ldquo;Sponsored listing&rdquo;, are not placed first in lists, and only the pages of a location with its own street address are open to search engines. We may reword your description so that each page reads differently, using only facts you gave us. They go live after payment. If we don&rsquo;t recognise a town, we check it first; if we decline the order, we refund it in full. It does not renew.</li>
          <li><b>Readers&rsquo; Choice award plaque, {usd(PRODUCTS.plaque_print.cents)}</b> (print-ready, letter size, with digital badge) or <b>digital badge, {usd(PRODUCTS.plaque_badge.cents)}</b>, one-time payment, for a business in a Readers&rsquo; Choice contest. It shows only the honour the business really has (nominee, finalist or winner). It is a file to print, not a physical plaque.</li>
          <li><b>Coupons.</b> A business that posts a coupon agrees to honor it until it expires, under the conditions it wrote. The discount is given by the business, not by us. We may remove coupons that are not honored.</li>
          <li><b>Directory banner, {usd(PRODUCTS.dir_banner_3.cents)} for 3 days or {usd(PRODUCTS.dir_banner_7.cents)} for 7 days</b>, one-time payment, from the moment of payment: a banner marked &ldquo;Sponsored&rdquo; on the guide&rsquo;s pages for the business&rsquo;s town, shown in rotation with other paid banners (one at random per view), never on a competitor&rsquo;s own page. Business Spotlight, Spotlight + Homepage and the Complete package include 7 days of banners. We may decline a banner (full refund).</li>
          <li><b>City guide ads.</b> Guide sponsor, {usd(PRODUCTS.guide_sponsor.cents)} a month: one sponsor per guide, renews monthly until canceled; you can cancel online at any time and keep the spot until the paid month ends. Coin hunt stop, {usd(PRODUCTS.guide_stop.cents)} a month: your business becomes a stop of the guide&rsquo;s coin hunt with a coupon you write and must honor while the stop is live; it renews monthly until canceled, online at any time, and we promise no number of visits. Guide banner, {usd(PRODUCTS.guide_banner_3.cents)} for 3 days or {usd(PRODUCTS.guide_banner_7.cents)} for 7 days, one-time payment, in rotation with other banners. All are marked &ldquo;Sponsored&rdquo;. City guides take no casino or gambling ads, with one exception: the sponsor spot is open to a licensed casino people can walk into, near the guide&rsquo;s city, at {usd(PRODUCTS.guide_casino.cents)} a month. It is labelled 21+, stays off the coin hunt page and goes live only after we approve it; if we decline, we refund it in full. Online casinos are never accepted. We may decline an ad (full refund).</li>
          <li><b>Complete package, {usd(PRODUCTS.spotlight_bundle.cents)}</b>, one-time payment: everything in Spotlight + Homepage, the Readers&rsquo; Choice award plaque (print-ready) with digital badge, and one coupon with your own code for up to 30 days, posted with the email used to buy the package. It does not renew.</li>
          <li><b>Monthly or yearly.</b> The monthly plans (Verified Pro, AI Assistant, Business Website, city guide sponsor and coin hunt stop) can also be paid for a year at once. You pay 9 months and get 12; the Standard website is $249 a year. It is one payment, it does not renew, and if you stop early the unused months are not refunded. If we end the service, we refund the unused months.</li>
          <li><b>Spotlight packs</b>, one-time payment: {SPOT_PACKS.map((p) => `${p.n} places for ${usd(p.cents)}`).join(" or ")}, at the same price for everyone. Each place is a Business Spotlight for one business whose owner agreed, in any state, and has to be used within 12 months. If we decline a business, the place returns to the pack.</li>
          <li><b>Spotlight is not a subscription.</b> It does not renew automatically. After 12 months the listing becomes a free listing again unless the owner buys Spotlight again.</li>
          <li><b>Clearly labelled.</b> Under U.S. Federal Trade Commission rules, the profile article is labelled &quot;Sponsored&quot; and says the business paid for it. Links in paid content are marked as sponsored for search engines. The newsroom does not report or endorse Spotlight content.</li>
          <li><b>The article is written from information the business provides</b>, with an optional writing assistant. The business is responsible for the facts it gives us. It goes live within 24 hours of payment unless we decline it.</li>
          <li><b>Refunds.</b> If we decline a Spotlight before it is published, we refund it in full. If you ask before the article is published, we refund it in full. After publication, payment is not refundable, but you can ask us at any time to correct the article or remove the listing.</li>
          <li><b>What we don&apos;t accept, free or paid:</b> adult services, cannabis, vape or tobacco shops, weapons, gambling, drugs or pills, and anything illegal or deceptive.</li>
          <li><b>Paying does not buy reviews.</b> A paid business cannot remove, hide or edit honest reviews, and gets no better or worse treatment in reviews.</li>
        </ul>

        <H>6. Reader reviews</H>
        <ul className="mt-2 list-disc space-y-1.5 pl-6 text-[16.5px] text-gray-800">
          <li>Reviews must describe a real experience with the business. One review per person per business, published only after the reviewer confirms their email address. Email addresses are never shown.</li>
          <li>We never write, buy or sell reviews, and businesses may not offer anything in exchange for a review, or review themselves or competitors. This follows the FTC rule on consumer reviews (16 CFR Part 465).</li>
          <li>We remove reviews only when they are spam, threats, hate speech, personal information, clearly not about a real experience, or illegal. We do not remove honest negative reviews.</li>
          <li>Reviews are the opinions of the readers who wrote them, not of {site.name}.</li>
          <li>Anyone can report a review with the &ldquo;Report&rdquo; link under it; we look at every report.</li>
        </ul>

        <H>7. Business websites, Standard and Premium (subscriptions)</H>
        <ul className="mt-2 list-disc space-y-1.5 pl-6 text-[16.5px] text-gray-800">
          <li>Monthly plans start at $9 for the first month, then renew at the listed monthly price; yearly plans are paid once a year. Prices are in US dollars and shown before payment.</li>
          <li>You can cancel at any time from the payment link in your emails or by replying to any of our emails; the website stays live until the end of the period already paid. Past periods are not refunded, except where the law requires it.</li>
          <li>If a renewal payment fails, the website is paused until it is paid; nothing is deleted.</li>
          <li>Premium places your business first in its town&apos;s list while you are subscribed, labelled as sponsored. It does not change your Express Score or your reviews.</li>
          <li>You are responsible for the content you add to your website (texts, photos, logos, prices) and confirm you have the right to use it. We may remove content that is unlawful or breaks these terms.</li>
        </ul>

        <H>8. Monthly articles and news briefs</H>
        <ul className="mt-2 list-disc space-y-1.5 pl-6 text-[16.5px] text-gray-800">
          <li>Articles and news briefs about a business are written with the help of AI from the information the business gives us and its listing, are always labelled as sponsored, and links in them are marked rel=&quot;sponsored&quot;.</li>
          <li>You can publish, change or skip each monthly article before it goes live; without an answer it is published after 3 days. A paid news brief that we decline is refunded in full.</li>
          <li>We do not publish claims we cannot support (&ldquo;best&rdquo;, &ldquo;#1&rdquo;, guarantees, invented prices or awards), or content on the topics listed in our advertising rules.</li>
        </ul>

        <H>9. Customer requests (quotes)</H>
        <ul className="mt-2 list-disc space-y-1.5 pl-6 text-[16.5px] text-gray-800">
          <li>A customer&apos;s request is shared with up to 3 local businesses, only with the customer&apos;s consent. Businesses with a website subscription receive the contact free; others can buy it.</li>
          <li>A purchased contact is refunded if the details are clearly fake (for example an email address that does not exist) and you tell us within 7 days. We do not guarantee that a customer hires you.</li>
          <li>Use customer details only to answer that request; never add them to mailing lists or sell them.</li>
        </ul>

        <H>10. Lawyers and other regulated professions</H>
        <P>Paid content for law firms is labelled &ldquo;Attorney Advertising&rdquo;. Law firms, doctors and other regulated professionals are responsible for making sure what they publish follows the rules of their state bar or licensing board. Nothing on {site.name} is legal, medical or financial advice.</P>

        <H>11. Limits of our responsibility</H>
        <P>The directory is provided as is. We work to keep it accurate but do not guarantee any listing, review, ranking or business. To the extent the law allows, our total liability for any paid service is limited to the amount you paid for it in the last 12 months. These terms are governed by the laws of the United States and of the state of the newspaper you used.</P>

        <H>12. Contact</H>
        <P>Questions, corrections, removal requests or requests for the open data: use the <a href="/contact" className="underline">contact page</a> or the buttons on each business page.</P>
      </main>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
