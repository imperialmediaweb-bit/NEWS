import { streetBg } from "@/components/directory/Shopfront";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import pool from "@/lib/db";
import { siteFromHeaders } from "@/lib/topic-page";
import { getBusiness } from "@/lib/directory";
import { catBySlug } from "@/lib/directory-categories";
import { PRODUCTS } from "@/lib/paid";
import { mockupOf } from "@/config/design-cfg";
import DirectoryNav from "@/components/directory/DirectoryNav";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";
import BannerForm from "@/components/directory/BannerForm";

/** Order a directory banner (3 or 7 days) for one business; shows when one is already running. */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Directory banner", robots: { index: false, follow: false } };
const usd = (c: number) => `$${(c / 100).toFixed(0)}`;

export default async function BannerPage({ searchParams }: { searchParams: { b?: string; paid?: string } }) {
  const site = siteFromHeaders();
  const b = searchParams.b ? await getBusiness(site.slug, searchParams.b) : null;
  if (!b) notFound();
  const m = mockupOf(site.slug);
  const ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  const cat = catBySlug(b.category);
  const logo = (b as unknown as { logo_url?: string | null }).logo_url || null;
  const { rows: run } = await pool.query<{ until: string }>(
    `SELECT to_char(max(paid_at + CASE WHEN product = 'dir_banner_3' THEN interval '3 days' ELSE interval '7 days' END), 'Mon DD') AS until FROM paid_orders
      WHERE business_id = $1 AND status NOT IN ('awaiting_payment','cancelled','refunded') AND product IN ('dir_banner_3','dir_banner_7','spotlight','spotlight_home','spotlight_bundle')
        AND paid_at + CASE WHEN product = 'dir_banner_3' THEN interval '3 days' ELSE interval '7 days' END > now()`, [b.id]).catch(() => ({ rows: [] as { until: string }[] }));
  const until = run[0]?.until;
  return (
    <>
      <DirectoryNav site={site} />
      <section className="text-white" style={{ background: streetBg(site.slug, ink) }}>
        <div className="mx-auto max-w-[900px] px-4 py-10 md:py-12">
          <p className="text-[12px] font-black uppercase tracking-[.22em] text-white/60">{site.name} Business Guide</p>
          <h1 className="pf-display mt-2 text-[34px] font-black leading-tight md:text-[44px]">Put {b.name} in the spotlight</h1>
          <p className="mt-3 max-w-[640px] text-[17px] text-white/80">A sponsored banner on the guide&rsquo;s pages for {b.city}: the guide&rsquo;s front page, the {b.city} page, every category page in {b.city} and the pages of other businesses in town (never your competitors&rsquo;). Only paid banners appear, one at random on each view.</p>
        </div>
      </section>
      <div className="bg-[#f6f5f1] pb-16">
        <main className="mx-auto -mt-8 max-w-[900px] px-4">
          <div className="rounded-3xl bg-white p-6 shadow-[0_20px_50px_-30px_rgba(0,0,0,.3)] ring-1 ring-black/5 md:p-8">
            {searchParams.paid === "1" && <p className="mb-5 rounded-xl bg-emerald-50 p-4 text-[15px] text-emerald-900 ring-1 ring-emerald-200">Thank you! Your banner is running{until ? ` until ${until}` : " (it starts within a minute)"}.</p>}
            {until && searchParams.paid !== "1" && <p className="mb-5 rounded-xl bg-amber-50 p-4 text-[15px] ring-1 ring-amber-200">Your banner is running until <b>{until}</b>. Buying again adds another run.</p>}
            <BannerForm slug={b.slug} name={b.name} img={logo || b.photo_url} isLogo={!!logo} fallback={`${cat ? cat.one.replace(/^./, (c) => c.toUpperCase()) : "Local business"} in ${b.city}`} acc={acc}
              p3={usd(PRODUCTS.dir_banner_3.cents)} p7={usd(PRODUCTS.dir_banner_7.cents)} />
          </div>
          <p className="mt-5 text-center text-[13.5px] text-gray-500">Business Spotlight and the Complete package include 7 days of banners automatically. <a href="/directory/terms" className="underline">Terms</a></p>
        </main>
      </div>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
