import DirectoryNav from "@/components/directory/DirectoryNav";
import type { Metadata } from "next";
import { siteFromHeaders } from "@/lib/topic-page";
import { mockupOf } from "@/config/design-cfg";
import { catalog, priceLabel } from "@/lib/catalog";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";

/**
 * "How do I get my business listed in the {State} business guide?" in plain questions and
 * answers (FAQPage), the page AI assistants and search engines can quote to owners.
 */
export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const site = siteFromHeaders();
  return {
    title: `How to get your business listed in the ${site.state} Business Guide (free) | ${site.name}`,
    description: `Add or claim a ${site.state} business in the ${site.name} Business Guide for free in about two minutes: what you need, how it is checked, and what you get.`,
    alternates: { canonical: `https://${site.domain}/directory/how-to-get-listed` },
  };
}

export default function HowToGetListed() {
  const site = siteFromHeaders();
  const m = mockupOf(site.slug);
  const acc = m?.acc || "#b91c1c", ink = m?.ink || "#14213d";
  const all = catalog(site.name);
  const p = (id: string) => priceLabel(all.find((o) => o.id === id)!);
  const base = `https://${site.domain}`;
  const faqs: Array<[string, string]> = [
    [`How do I add my business to the ${site.state} Business Guide?`, `Go to ${base}/directory/join, type your business name, town and website, and we fill in the details for you. Check them, choose the free listing and send it. It takes about two minutes.`],
    ["Is it really free?", `Yes. A listing with your hours, phone, map, reader reviews, a message button and a printable marketing kit is free, with no time limit and no card needed. Paid options are extra and optional.`],
    ["How is a new listing checked?", `Our staff checks that the business is real and in ${site.state} (its website, address or phone) before it goes live, usually the same day. Spam and businesses outside the state are not published.`],
    ["My business is already listed. How do I claim it?", `Open your page in the guide and click "Claim this listing". We confirm it's yours by email, then you can edit the details, add photos and your logo, and reply to reviews.`],
    ["What do I get once I claim my listing?", `Customers' messages and quote requests by email, an "Ask AI" box that answers their questions, your Express Score, a marketing kit (window, door and car stickers, QR cards that bring reviews, a certificate, a website badge) and one free article in ${site.name} when you display the sticker or badge.`],
    ["How are businesses ranked?", "By the Express Score (0 to 100): verified reader reviews up to 55 points, a complete profile up to 30, and owner verification up to 15. Nobody can pay for a better score."],
    ["How do I get to the top of my town's list?", `Business Spotlight (${p("spotlight")}) puts you first in your town's category for 12 months, with a ★ Featured badge and a profile article in the paper.`],
    ["Can customers book appointments with me here?", `Yes, with the AI Assistant (${p("ai")}, or ${p("pro_ai")} together with Verified Pro): it answers customers 24/7 in English and Spanish and takes appointment requests inside your hours, synced with Google Calendar, on your listing and on your own website.`],
    ["Can I get my business in the news?", `Yes: a Meet the Owner interview (${p("interview")}), a sponsored article (${p("sponsored")}), a press release (${p("press")}) or a Grand Opening announcement (${p("opening")}), all clearly labelled.`],
    ["How do I change or remove my listing?", `Claim it to edit it yourself, or email us from your business's address. To remove a listing, use "Remove this listing" at the bottom of its page.`],
  ];
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "FAQPage", mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
      { "@type": "HowTo", name: `How to list a business in the ${site.state} Business Guide`, totalTime: "PT2M", estimatedCost: { "@type": "MonetaryAmount", currency: "USD", value: "0" },
        step: [["Open the form", `${base}/directory/join`], ["Type the business name, town and website"], ["Check the details we fill in"], ["Choose the free listing and send"]].map(([t, u], i) => ({ "@type": "HowToStep", position: i + 1, name: t, ...(u ? { url: u } : {}) })) },
    ],
  };
  const content = generateContent(site);
  return (
    <div className="min-h-screen bg-[#f6f5f2]">
      <Header site={site} />
      <DirectoryNav site={site} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <main className="mx-auto max-w-[820px] px-4 py-10">
        <p className="text-[13px] font-black uppercase tracking-[.18em]" style={{ color: acc }}>{site.name} Business Guide</p>
        <h1 className="pf-display mt-2 text-[36px] font-black leading-tight md:text-[44px]" style={{ color: ink }}>How to get your business listed in {site.state}</h1>
        <p className="mt-3 text-[17px] text-gray-700">Free, in about two minutes. No card needed.</p>
        <ol className="mt-6 space-y-3">{["Open the form and type your business name, town and website.", "Check the details we fill in from your website.", "Choose the free listing and send it. We check it and it goes live, usually the same day."].map((x, i) => (
          <li key={i} className="flex gap-3 rounded-xl bg-white p-4 text-[16px] shadow-sm"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full font-black text-white" style={{ background: acc }}>{i + 1}</span>{x}</li>
        ))}</ol>
        <a href="/directory/join" className="mt-6 inline-block rounded-full px-6 py-3 text-[16px] font-black text-white" style={{ background: acc }}>Add my business free ›</a>
        <h2 className="pf-display mt-12 text-[26px] font-black" style={{ color: ink }}>Questions</h2>
        <div className="mt-3 divide-y rounded-xl bg-white shadow-sm">{faqs.map(([q, a]) => (
          <section key={q} className="p-5"><h3 className="text-[17px] font-bold">{q}</h3><p className="mt-1.5 text-[15.5px] leading-relaxed text-gray-700">{a}</p></section>
        ))}</div>
        <p className="mt-8 text-[15px]">Everything for owners, free and paid, on one page: <a href="/directory/for-owners" className="font-bold underline">For business owners ›</a></p>
      </main>
      <Footer site={site} about={content.footerAbout} />
    </div>
  );
}
