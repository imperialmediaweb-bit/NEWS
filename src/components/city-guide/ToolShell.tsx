import type { Metadata } from "next";
import Footer from "@/components/Footer";
import GuideAdView, { OpenSpot } from "@/components/city-guide/GuideAd";
import { generateContent } from "@/data/generate-content";
import type { siteFromHeaders } from "@/lib/topic-page";
import { mockupOf, shade } from "@/config/design-cfg";
import { guideTopics } from "@/lib/city-guides";
import type { CityGuide } from "@/lib/city-guides/types";
import { guideBanners, guideSponsor, sponsorFor } from "@/lib/guide-ads";

type Head = { slug: string; title: string; description: string; h1: string; small: string; img: string; answer: string; checked: string };

type SiteConfig = ReturnType<typeof siteFromHeaders>;

export const toolMeta = (site: SiteConfig, g: CityGuide, h: Head): Metadata => {
  const url = `https://${site.domain}/guide/${g.slug}/${h.slug}`;
  return { title: { absolute: h.title }, description: h.description, alternates: { canonical: url }, robots: g.published ? undefined : { index: false }, openGraph: { title: h.title, description: h.description, url, images: [`https://${site.domain}/guide/${g.slug}/hero.webp`] } };
};

/** The frame of the guide's tool pages: photo guide, cruise day, trip cost. */
export default async function ToolShell({ site, g, h, faqs, ld = [], children }: { site: SiteConfig; g: CityGuide; h: Head; faqs: Array<[string, string]>; ld?: object[]; children: React.ReactNode }) {
  const m = mockupOf(site.slug), ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  const base = `https://${site.domain}`, path = `/guide/${g.slug}`, url = `${base}${path}/${h.slug}`;
  const [paid, ads] = await Promise.all([guideSponsor(site.slug, g.slug).catch(() => null), guideBanners(site.slug, g.slug, 1).catch(() => [])]);
  const sponsor = sponsorFor(paid, h.slug);
  const all = guideTopics(g), menu = all.filter((t) => ["explore", "cruise-day", "trip-cost", "today", "this-weekend"].includes(t.slug));
  const data = [
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["Home", base], [`${g.name} Guide`, base + path], [h.h1, url]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    { "@context": "https://schema.org", "@type": "WebPage", name: h.title, description: h.description, url, inLanguage: "en-US", dateModified: new Date(`${h.checked} 12:00 UTC`).toISOString().slice(0, 10), publisher: { "@type": "NewsMediaOrganization", name: site.name, url: base }, speakable: { "@type": "SpeakableSpecification", cssSelector: [".cg-answer p"] }, about: { "@type": "City", name: `${g.name}, ${g.state}` } },
    ...ld,
  ];
  return (
    <div className="cg" style={{ "--ink": ink, "--acc": acc, "--acc-dark": shade(acc, 0.24) } as React.CSSProperties}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
      <header className="cg-top"><div>
        <div className="cg-brand"><a href={path} style={{ textDecoration: "none" }}><b>{g.name} Express Guide</b></a><span className="cg-by">by <a href="/">{site.name}</a></span></div>
        <nav className="cg-menu" aria-label={`${g.name} guide`}>
          {menu.map((t) => <a key={t.slug} href={`${path}/${t.slug}`} aria-current={t.slug === h.slug ? "page" : undefined}>{t.menu}</a>)}
          <a href="#pages">All pages</a>
          <a href={`${path}#plan`}>Plan my trip</a>
        </nav>
      </div></header>
      {site.slug === "florida-express" && <p className="cg-aff">Some links in this guide are affiliate links. We may earn a commission if you buy or book.</p>}
      <main>
        <div className="cg-sub">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/guide/${g.slug}/${h.img}.webp`} alt="" width={1536} height={1024} fetchPriority="high" />
          <div><h1>{h.h1}<small>{h.small}</small></h1></div>
        </div>
        <section className="cg-wrap cg-answer"><p>{h.answer}</p></section>
        {children}
        <div className="cg-wrap" style={{ paddingTop: 44 }}>{sponsor ? <GuideAdView ad={sponsor} sponsor guide={g.name} /> : ads[0] ? <GuideAdView ad={ads[0]} guide={g.name} /> : <OpenSpot guide={g.name} slug={g.slug} />}</div>
        <section className="cg-wrap cg-faq"><h2>Quick answers</h2><div style={{ marginTop: 18 }}>{faqs.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>
        <nav id="pages" className="cg-wrap cg-topics" aria-label="More pages">
          {all.filter((t) => t.slug !== h.slug).map((t) => <a key={t.slug} href={`${path}/${t.slug}`}><b>{t.label}</b>{t.about.replace(/^./, (x) => x.toUpperCase())}</a>)}
          <a href={path}><b>Plan the whole trip</b>Tell the guide your dates and budget and get a day by day plan</a>
        </nav>
        <p className="cg-wrap cg-small" style={{ paddingTop: 30, paddingBottom: 72 }}>Facts checked {h.checked}. Prices and hours change, so confirm on the linked page before you go. The picture at the top is a drawing made with AI, not a photo.</p>
      </main>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </div>
  );
}
