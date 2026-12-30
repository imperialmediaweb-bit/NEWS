import DirectoryNav from "@/components/directory/DirectoryNav";
import type { Metadata } from "next";
import { siteFromHeaders } from "@/lib/topic-page";
import { getBusiness, searchBusinesses } from "@/lib/directory";
import DealsNav from "@/components/deals/DealsNav";
import { dealsTheme } from "@/lib/deals/theme";
import "../../deals/deals.css";
import "../../coupons/coupons.css";
import "../../snip-squad/squad.css";
import "./find.css";
import { PRODUCTS } from "@/lib/paid";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";
import DealForm from "@/components/directory/DealForm";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> { return { title: "Post a deal", robots: { index: false, follow: true } }; }

export default async function DealPage({ searchParams }: { searchParams: { b?: string; find?: string; cancelled?: string; sent?: string } }) {
  const site = siteFromHeaders();
  const b = searchParams.b ? await getBusiness(site.slug, searchParams.b) : null;
  if (!b) return <FindBusiness site={site} find={String(searchParams.find || "").trim().slice(0, 80)} />;
  const price = `$${(PRODUCTS.deal.cents / 100).toFixed(0)}`;
  return (
    <>
      <DirectoryNav site={site} />
      <main className="mx-auto max-w-[760px] px-4 py-10">
        <p className="text-[13px] font-black uppercase tracking-[.2em] text-gray-500">{b.name} · {b.city}</p>
        <h1 className="mt-1 text-[32px] font-black leading-tight md:text-[42px]">Post a deal or coupon</h1>
        <p className="mt-3 text-[17px] text-gray-700">Your offer shows on your page, at the top of your listing in {b.city} and on the {site.state} deals page, for up to 30 days. Free with an Express code, or {price} once with your own code.</p>
        {searchParams.sent && <p className="mt-5 rounded-2xl bg-green-50 p-5 text-[16px] font-semibold text-green-800">Check your email: we sent a link to publish your free coupon. One click and it is live, with a printable version.</p>}
        {searchParams.cancelled && <p className="mt-5 bg-amber-50 p-4 font-semibold text-amber-800">Payment cancelled. Nothing was charged.</p>}
        <DealForm slug={b.slug} price={price} siteName={site.name} abbr={site.stateAbbr} accent={site.accent || "#b91c1c"} />
      </main>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}

/** "Post a coupon" without a business chosen: the owner finds their own page first (this address used to be a 404). */
async function FindBusiness({ site, find }: { site: ReturnType<typeof siteFromHeaders>; find: string }) {
  const found = find.length > 1 ? await searchBusinesses(site.slug, find, undefined, 12).catch(() => []) : [];
  return (
    <>
      <DealsNav site={site} on="post" />
      <main className="fd noskim" style={dealsTheme(site)}>
        <section className="fd-w pc">
          <h1>Post a coupon</h1>
          <p className="fd-sub">Three ways in. Which one is you?</p>
          <ul className="sq-doors">
            <li><a href="#find"><b>I own a local business</b><span>For customers who come in or call. Your first coupon, with our code, is free.</span><em>Find my business</em></a></li>
            <li><a href="/coupons/store"><b>I run an online store</b><span>For shoppers in all of America or only {site.state}. The first coupon is free.</span><em>Post for my store</em></a></li>
            <li><a href="/snip-squad"><b>I found a coupon</b><span>Bring a coupon that works, with proof, and get your name on the board.</span><em>Join the Snip Squad</em></a></li>
          </ul>
          <h2>Local business: find your page</h2>
          <p className="fd-sub">Coupons are posted from your page in the {site.state} Business Guide. Find your business first.</p>
          <form action="/directory/deal" className="pc-form">
            <label htmlFor="find">Business name</label>
            <div><input id="find" name="find" required minLength={2} maxLength={80} defaultValue={find} autoComplete="organization" /><button type="submit">Find it</button></div>
          </form>
          {found.length > 0 && <ul className="pc-list">{found.map((x) => (
            <li key={x.slug}><a href={`/directory/deal?b=${x.slug}`}><b>{x.name}</b><span>{x.city}</span><em>Post a coupon</em></a></li>
          ))}</ul>}
          {find.length > 1 && !found.length && <p className="pc-none"><b>No business called “{find}” yet.</b> Try a shorter name, or add your business first.</p>}
          <p className="pc-add">Not in the guide? <a href="/directory/join">Add your business free</a>, then post your coupon.</p>
        </section>
      </main>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
