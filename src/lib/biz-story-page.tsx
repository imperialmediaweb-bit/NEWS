import type { Metadata } from "next";
import pool from "@/lib/db";
import { siteFromHeaders } from "@/lib/topic-page";
import { mockupOf } from "@/config/design-cfg";
import { PRODUCTS } from "@/lib/paid";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";
import { Crumbs, PhotoHero } from "@/components/directory/parts";
import BizStoryForm from "@/components/BizStoryForm";

/** The order pages for "Meet the Owner" and "Grand Opening": what you get, the price, the form. */
type Mode = "owner_interview" | "grand_opening";
const COPY: Record<Mode, { path: string; crumb: string; title: (s: string) => string; h1: string; sub: (s: string) => string; points: string[]; faq: Array<[string, string]> }> = {
  owner_interview: {
    path: "/meet-the-owner", crumb: "Meet the Owner",
    title: (s) => `Meet the Owner: Tell Your Story in ${s}`,
    h1: "Meet the Owner: your story, in the paper",
    sub: (s) => `Answer six questions about your business and ${s} publishes your interview, with your photo, in your own words.`,
    points: ["Your interview as an article on the paper, permanent, with your photo", "A link to your website and your directory listing", "A certificate of publication and a framed-article PDF to print", "Share buttons, so customers and friends see it"],
    faq: [["Who writes it?", "You do: your answers are published as written, under the label \"Meet the Owner: sponsored interview\". We only check it is not misleading or unlawful."], ["How fast?", "Usually within one business day of payment."], ["Can I edit it later?", "Yes, reply to our email with the change."]],
  },
  grand_opening: {
    path: "/grand-opening", crumb: "Grand Opening",
    title: (s) => `Announce Your Grand Opening in ${s}`,
    h1: "Announce your grand opening",
    sub: (s) => `Opening a new business or location? Tell ${s} readers when, where and what's on offer.`,
    points: ["Your opening announcement as an article on the paper", "Date, address, hours and your opening offer", "A link to your website and your free directory listing", "Share buttons for your customers and neighbours"],
    faq: [["When should I publish it?", "One to three weeks before opening day works best."], ["How fast?", "Usually within one business day of payment."], ["Is a directory listing included?", "Yes, list your business free in our directory so readers find you after the opening."]],
  },
};

export function bizStoryMeta(mode: Mode): Metadata {
  const site = siteFromHeaders();
  const c = COPY[mode];
  return { title: `${c.title(site.name)} ($${PRODUCTS[mode].cents / 100})`, description: c.sub(site.name), alternates: { canonical: `https://${site.domain}${c.path}` } };
}

export async function BizStoryPage({ mode, slug, paid, rewardT, rewardB, free }: { mode: Mode; slug?: string; paid?: boolean; rewardT?: string; rewardB?: number; free?: boolean }) {
  const site = siteFromHeaders();
  const c = COPY[mode];
  const m = mockupOf(site.slug);
  const ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  const price = PRODUCTS[mode].cents / 100;
  const { rows } = slug
    ? await pool.query(`SELECT name, city, website FROM businesses WHERE site_slug = $1 AND slug = $2`, [site.slug, slug.slice(0, 200)]).catch(() => ({ rows: [] }))
    : { rows: [] as Array<{ name: string; city: string; website: string | null }> };
  let pre = rows[0] ? { business: rows[0].name, city: rows[0].city, website: rows[0].website || undefined } : undefined;
  // the free article earned with the sticker or the badge
  let reward: { t: string; b: number } | undefined;
  if (mode === "owner_interview" && rewardT && rewardB) {
    const { ownerBusinesses } = await import("@/lib/directory-owner");
    const { rewardOf } = await import("@/lib/sticker-reward");
    const own = await ownerBusinesses(rewardT, site.slug).catch(() => null);
    const biz = own?.businesses.find((x: { id: number }) => x.id === rewardB);
    const rw = biz ? await rewardOf(biz.id) : null;
    if (biz && rw?.status === "approved" && !rw.used_order) { reward = { t: rewardT, b: rewardB }; pre = { business: biz.name, city: biz.city, website: biz.website || undefined }; }
  }
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: c.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }) }} />
      <Header site={site} />
      <PhotoHero ink={ink} acc={acc} kicker={`${site.name} · $${price}`} crumbs={<Crumbs domain={site.domain} items={[[c.crumb, c.path]]} />} title={<>{c.h1}</>} sub={<p>{c.sub(site.name)}</p>} />
      <div className="bg-[#f6f5f1]">
        <main className="mx-auto grid max-w-[1050px] gap-8 px-4 py-9 lg:grid-cols-[1fr_320px]">
          <div className="min-w-0">
            {paid ? <p className="rounded-2xl bg-green-50 p-5 text-[17px] font-bold text-green-800 ring-1 ring-green-200">{free ? "Thank you! Your free article is in. We publish it within one business day and email you the link." : "Thank you! Your payment is in. We publish it within one business day and email you the link."}</p>
              : <>{reward && <p className="mb-4 rounded-2xl bg-green-50 p-4 text-[16px] font-bold text-green-800 ring-1 ring-green-200">🎉 This one is free: thank you for showing your {site.name} sticker or badge.</p>}<BizStoryForm mode={mode} price={price} acc={acc} siteName={site.name} prefill={pre} reward={reward} /></>}
          </div>
          <aside className="space-y-5">
            <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
              <p className="text-[30px] font-black">${price}</p>
              <p className="text-[13px] text-gray-500">one payment</p>
              <ul className="mt-3 space-y-2 text-[14.5px]">{c.points.map((p) => <li key={p}>✓ {p}</li>)}</ul>
            </div>
            <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
              {c.faq.map(([q, a]) => <div key={q} className="mb-3"><p className="text-[15px] font-bold">{q}</p><p className="text-[14px] text-gray-700">{a}</p></div>)}
            </div>
          </aside>
        </main>
      </div>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
