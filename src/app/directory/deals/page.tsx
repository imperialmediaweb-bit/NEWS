import DirectoryNav from "@/components/directory/DirectoryNav";
import type { Metadata } from "next";
import { siteFromHeaders } from "@/lib/topic-page";
import { liveDeals } from "@/lib/directory";
import { PRODUCTS } from "@/lib/paid";
import { catBySlug } from "@/lib/directory-categories";
import { mockupOf } from "@/config/design-cfg";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";

/** Local deals and coupons in the state, from businesses in the directory. */
export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const site = siteFromHeaders();
  const n = (await liveDeals(site.slug, { limit: 10 }).catch(() => [])).length;
  return { title: `${site.state} Deals and Coupons From Local Businesses`, description: `Current deals and coupons from ${site.state} businesses, on ${site.name}.`, alternates: { canonical: `https://${site.domain}/directory/deals` }, robots: n >= 3 ? undefined : { index: false, follow: true } };
}

export default async function Deals() {
  const site = siteFromHeaders();
  const deals = await liveDeals(site.slug).catch(() => []);
  const price = `$${(PRODUCTS.deal.cents / 100).toFixed(0)}`;
  const m = mockupOf(site.slug);
  const ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  return (
    <>
      <Header site={site} />
      <DirectoryNav site={site} />
      <section className="relative overflow-hidden text-white" style={{ background: `radial-gradient(1200px 400px at 85% 0%, ${acc}55, transparent 60%), ${ink}` }}>
        <div aria-hidden className="pointer-events-none absolute -right-10 top-8 hidden rotate-12 select-none text-[220px] leading-none opacity-[.08] md:block">%</div>
        <div className="relative mx-auto max-w-[1160px] px-4 py-12 md:py-16">
          <p className="text-[12.5px] font-black uppercase tracking-[.22em] text-white/70">{site.name} · Local offers</p>
          <h1 className="pf-display mt-3 text-[38px] font-black leading-[1.02] md:text-[60px]">{site.state} deals <span className="opacity-60">&amp;</span> coupons</h1>
          <p className="mt-4 max-w-[640px] text-[17px] leading-relaxed text-white/85">Real offers posted by local businesses in the {site.name} directory: discounts, free extras and opening specials. Check the details with the business before you go.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <span className="rounded-full bg-white/10 px-4 py-2 text-[14px] font-bold ring-1 ring-white/20">🏷️ {deals.length} live {deals.length === 1 ? "deal" : "deals"}</span>
            <span className="rounded-full bg-white/10 px-4 py-2 text-[14px] font-bold ring-1 ring-white/20">✓ Posted by the owners</span>
            <span className="rounded-full bg-white/10 px-4 py-2 text-[14px] font-bold ring-1 ring-white/20">Free for shoppers</span>
          </div>
        </div>
      </section>
      <div className="bg-[#f6f5f1]">
        <main className="mx-auto max-w-[1160px] px-4 py-10">
          {deals.length ? (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {deals.map((d) => (
                <article key={d.id} className="relative flex flex-col overflow-hidden rounded-2xl bg-white shadow-[0_8px_24px_-12px_rgba(0,0,0,.18)] ring-1 ring-black/5 transition hover:-translate-y-0.5">
                  <div className="flex items-center justify-between px-5 py-3 text-white" style={{ background: acc }}>
                    <span className="text-[12px] font-black uppercase tracking-[.16em]">{catBySlug(d.category)?.icon} {d.city}{d.code && /EXPRESS/i.test(d.code) ? " · Express code" : ""}</span>
                    <span className="text-[12px] font-bold opacity-90">until {new Date(d.expires_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <h2 className="pf-display text-[23px] font-black leading-tight">{d.title}</h2>
                    <a href={`/directory/listing/${d.biz_slug}`} className="mt-1 text-[15px] font-bold text-gray-700 hover:underline">{d.biz_name} ›</a>
                    {d.details && <p className="mt-3 text-[15px] leading-relaxed text-gray-700">{d.details}</p>}
                    <a href={`/directory/coupon/${d.id}`} className="mt-4 self-start rounded-full px-4 py-2 text-[13.5px] font-black ring-1 ring-gray-300 hover:ring-gray-900">🖨 Print coupon</a>
                    {d.code && <div className="mt-auto pt-4"><p className="text-[11px] font-black uppercase tracking-[.16em] text-gray-400">Code</p><p className="mt-1 inline-block rounded-lg border-2 border-dashed px-4 py-1.5 font-mono text-[18px] font-black tracking-wider" style={{ borderColor: acc, color: acc }}>{d.code}</p></div>}
                  </div>
                  <span aria-hidden className="absolute left-0 top-[46px] h-4 w-2 -translate-x-1/2 rounded-full bg-[#f6f5f1]" />
                  <span aria-hidden className="absolute right-0 top-[46px] h-4 w-2 translate-x-1/2 rounded-full bg-[#f6f5f1]" />
                </article>
              ))}
            </div>
          ) : (
            <div className="grid items-center gap-8 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-black/5 md:grid-cols-[1.2fr_1fr] md:p-10">
              <div>
                <p className="text-[12.5px] font-black uppercase tracking-[.2em]" style={{ color: acc }}>Coming soon</p>
                <h2 className="pf-display mt-2 text-[30px] font-black leading-tight md:text-[38px]">No live deals in {site.state} this week</h2>
                <p className="mt-3 text-[16px] leading-relaxed text-gray-700">Offers appear here as soon as local businesses post them. Meanwhile, see who is open right now or ask three businesses for a free quote.</p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <a href="/directory" className="rounded-full px-5 py-3 text-[15px] font-black text-white" style={{ background: acc }}>Browse the directory ›</a>
                  <a href="/directory/join" className="rounded-full px-5 py-3 text-[15px] font-black ring-1 ring-gray-300 hover:ring-gray-900">I own a business</a>
                </div>
              </div>
              <div className="rounded-2xl p-6 text-white" style={{ background: ink }}>
                <p className="pf-display text-[22px] font-black">Own a business? Post a deal</p>
                <ol className="mt-3 space-y-2 text-[15px] text-white/85">
                  <li><b className="text-white">1.</b> Add or claim your listing (2 minutes, free).</li>
                  <li><b className="text-white">2.</b> Open your owner page and write the offer ({price}, up to 30 days).</li>
                  <li><b className="text-white">3.</b> It shows here and on your listing, with a printable coupon for your counter.</li>
                </ol>
                <a href="/directory/join" className="mt-5 inline-block rounded-full bg-white px-5 py-2.5 text-[14.5px] font-black text-gray-900">Post my deal ›</a>
              </div>
            </div>
          )}
        </main>
      </div>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
