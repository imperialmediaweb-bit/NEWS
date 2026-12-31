import CopyCode from "@/components/deals/CopyCode";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "../../deals/deals.css";
import "../../worth-it/worth-it.css";
import "../coupons.css";
import "./store.css";
import DealsNav from "@/components/deals/DealsNav";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";
import facts from "@/data/state-shopping.json";
import { siteFromHeaders } from "@/lib/topic-page";
import { dealsTheme } from "@/lib/deals/theme";
import { dealsFor, usd } from "@/lib/deals";
import { liveCards } from "@/lib/deals/cards";
import { breakEven, citiesOf, partnersOf } from "@/lib/deals/partners";
import { partnerLink, partnerStores, rideLink } from "@/lib/cj";
import Coupons from "../../worth-it/Coupons";
import ToolBox, { Reveal } from "./Tools";

/** /coupons/aosom: one page per partner store, on one paper only (src/lib/deals/partners.ts). Codes are live from the partner program. */
export const dynamic = "force-dynamic";
type Props = { params: { store: string } };
const get = (slug: string) => { const site = siteFromHeaders(), all = partnersOf(site.slug, site.state); return { site, all, p: all.find((x) => x.slug === slug) }; };
const named = (s: string) => s.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
const STATES = [...Object.entries(facts as unknown as Record<string, { tax: number[] }>).map(([k, v]) => [named(k), v.tax[3]] as [string, number]), ["South Dakota", 6.11] as [string, number]].sort((a, b) => a[0].localeCompare(b[0]));

export function generateMetadata({ params }: Props): Metadata {
  const { site, p } = get(params.store);
  if (!p) return { robots: { index: false } };
  const url = `https://${site.domain}/coupons/${p.slug}`, images = [`https://${site.domain}/deals/p/${p.slug}-b.webp`];
  return { title: { absolute: p.title }, description: p.desc, alternates: { canonical: url }, ...(dealsFor(site.slug) ? {} : { robots: { index: false, follow: true } }), openGraph: { title: p.title, description: p.desc, url, images }, twitter: { card: "summary_large_image", title: p.title, description: p.desc, images } };
}

export default async function StorePage({ params }: Props) {
  const { site, all, p } = get(params.store);
  if (!p) notFound();
  const [live, stores, ride, plain] = await Promise.all([
    liveCards(site).catch(() => null), partnerStores(site.slug, `page-${p.slug}`).catch(() => []),
    p.tool === "fare" ? rideLink(site.slug, site.state, "page-carmel").catch(() => null) : null, partnerLink(p.site, site.slug, `page-${p.slug}`),
  ]);
  const cards = (live?.cards || []).filter((c) => p.match.test(c.seller) && c.href), top = cards.find((c) => c.code) || cards.find((c) => /\d|\bfree\b/i.test(c.title)) || null;
  const mine = stores.find((s) => p.match.test(s.name))?.href || ride, shop = mine || plain.href, rel = mine ? "sponsored nofollow noopener" : plain.rel, paid = rel.startsWith("sponsored") || cards.some((c) => c.rel.startsWith("sponsored"));
  const cities = p.tool === "pass" ? citiesOf(site.slug) : [], nat = site.slug === "florida-express", url = `https://${site.domain}/coupons/${p.slug}`;
  const pc = Number(top?.code ? top.title.match(/(\d{1,2}) ?%/)?.[1] || 0 : 0), money = (n: number) => (n ? usd(n) : "Free");
  const faqs: Array<[string, string]> = [[`Is there a ${p.name} coupon code today?`, top?.code ? `Yes: ${top.title.replace(/\.$/, "")}, with the code ${top.code}${top.ends ? `, until ${top.ends}` : ""}. It came to us from the ${p.name} partner program.` : p.none], ...p.faqs.filter(([q]) => !/^Is there a CityPASS promo code/.test(q))];
  const data = [
    { "@context": "https://schema.org", "@type": "WebPage", name: p.title, description: p.desc, url, about: { "@type": "Organization", name: p.name, url: new URL(p.site).origin }, primaryImageOfPage: `https://${site.domain}/deals/p/${p.slug}-b.webp`, publisher: { "@type": "NewsMediaOrganization", name: site.name, url: `https://${site.domain}` } },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["Home", `https://${site.domain}`], [`${site.state} coupons and deals`, `https://${site.domain}/coupons`], [p.name, url]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) },
  ];
  const go = <a href={shop} rel={rel} target="_blank" data-track="partner_offer">Go to {p.name}</a>;
  return (
    <>
      <DealsNav site={site} on="coupons" />
      <main className="fd pp noskim" style={dealsTheme(site)}>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
        <section className="fd-hero pp-hero"><div className="fd-w">
          <div>
            <p className="pp-crumb"><a href="/coupons">All coupons</a> / {p.name}</p>
            <h1>{p.h1}</h1>
            <p className="pp-answer">{p.answer}</p>
            <div className="pp-now"><p>{top?.code ? <><b>Code today:</b> <CopyCode code={top.code} href={top.href} rel={top.rel} inline /> {top.title}{top.ends && `, ends ${top.ends}`}</> : top ? <><b>Offer today:</b> {top.title}{top.ends && `, ends ${top.ends}`}. No code needed.</> : p.none}</p></div>
            <small>Store rules checked {p.checked}. Codes update several times a day.{paid && ` Affiliate links: ${site.name} may earn a commission if you buy, at no extra cost to you.`}</small>
          </div>
          <Reveal slug={p.slug} name={p.name} open={p.open} alt={p.alt} offer={top && { title: top.title, code: top.code, href: top.href, rel: top.rel }} shop={shop} rel={rel} />
        </div></section>

        {cards.length > 0 && <section id="live" className="fd-w"><h2>{p.name} offers live now</h2><p className="fd-sub">Used one? Tell other readers if it worked.</p><Coupons cards={cards} /></section>}

        <section id="tool" className="fd-w">{p.tool === "pass" ? <><h2>{p.toolTitle}</h2><p className="fd-sub">{p.toolText}</p><ToolBox tool={p.tool} slug={p.slug} states={[]} percent={0} home="" cities={cities} /></>
          : <div className="pp-two"><div><h2>{p.toolTitle}</h2><p className="fd-sub">{p.toolText}</p><ToolBox tool={p.tool} slug={p.slug} states={p.tool === "cost" || p.tool === "wine" ? STATES : []} percent={pc} home={site.state} cities={[]} /></div>
            <div><h2>{p.failTitle}</h2><ul className="pp-fail">{p.fail.map((x) => <li key={x}>{x}</li>)}</ul></div></div>}</section>

        {nat && cities.length > 0 && <section id="cities" className="fd-w"><h2>CityPASS prices by city</h2><p className="fd-sub">Sorted by discount. “Pays from” counts the most expensive places first, at the highest box office price. Busch Gardens is often much cheaper on its own site, so in Tampa Bay count on about three places.</p>
          <div className="fd-table"><table><thead><tr><th scope="col">City</th><th scope="col">Up to</th><th scope="col">Adult</th><th scope="col">Child</th><th scope="col">Places</th><th scope="col">Pays from</th></tr></thead>
            <tbody>{[...cities].sort((a, b) => b.pct - a.pct).map((x) => { const k = x.packs[0], e = breakEven(x); return <tr key={x.key}><th scope="row">{x.name}</th><td data-l="Up to">{x.pct}%</td><td data-l="Adult">{x.packs.length > 1 && "from "}{usd(k.adult)}</td><td data-l="Child">{usd(k.child)}, ages {x.ages}</td><td data-l="Places">{k.n}</td><td data-l="Pays from">{e ? `${e.names.length} ${e.names.length === 1 ? "place" : "places"}` : ""}</td></tr>; })}</tbody></table></div>
          <p className="fd-own"><b>Visiting Florida?</b> Read our guides to <a href="/life/tampa-bay-citypass-price-attractions-worth-it">Tampa Bay CityPASS</a> and <a href="/life/orlando-citypass-what-it-is-prices-who-it-suits">Orlando CityPASS tickets</a>, or compare <a href="/deals">Florida theme park prices</a>.</p></section>}

        {!nat && cities.map((x) => <section key={x.key} id={x.key} className="fd-w"><h2>What {x.name} CityPASS covers</h2><p className="fd-sub">{x.note}</p>
          <div className="fd-table pp-flat"><table><thead><tr><th scope="col">Place</th><th scope="col">Adult ticket</th><th scope="col">Child ticket</th></tr></thead>
            <tbody>{[...x.places].sort((a, b) => b[1] - a[1]).map(([n, a, c]) => <tr key={n}><th scope="row">{n}</th><td data-l="Adult ticket">{usd(a)}</td><td data-l="Child ticket">{money(c)}</td></tr>)}</tbody></table></div></section>)}

        <section id="save" className="fd-w"><h2>{nat && p.tool === "pass" ? "Where the savings are" : p.tool === "pass" ? "The prices, side by side" : `Ways to pay less at ${p.name}`}</h2>
          <div className="fd-table"><table><thead><tr>{(p.tool === "pass" && !nat ? ["Pass", "Price", "What that means"] : ["You save", "How", "The catch"]).map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
            <tbody>{p.save.map(([a, b, d]) => <tr key={a + b}><th scope="row">{a}</th><td data-l={p.tool === "pass" && !nat ? "Price" : "How"}>{b}</td><td data-l={p.tool === "pass" && !nat ? "Means" : "Catch"}>{d}</td></tr>)}</tbody></table></div>
          <p className="pp-go">{go}{rel.startsWith("sponsored") && <small>Affiliate link</small>}</p></section>

        <section id="rules" className="fd-w"><div className={p.tool === "pass" ? "pp-two" : undefined}>
          <div><h2>{p.rulesTitle}</h2><div className="fd-table pp-flat"><table><tbody>{p.rules.map(([a, b]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td></tr>)}</tbody></table></div></div>
          {p.tool === "pass" && <div><h2>{p.failTitle}</h2><ul className="pp-fail">{p.fail.map((x) => <li key={x}>{x}</li>)}</ul></div>}</div></section>

        <section id="ask" className="fd-w fd-faq"><h2>Questions about {p.name}</h2>{faqs.map(([q, a], i) => <details key={q} open={i === 0}><summary>{q}</summary><p>{a}</p></details>)}</section>

        <section id="more" className="fd-w"><h2>Coupons from other stores</h2>
          <ul className="pp-more">{all.filter((x) => x.slug !== p.slug).map((x) => <li key={x.slug}><a href={`/coupons/${x.slug}`}>{x.name}</a></li>)}<li><a href="/coupons">All live coupons</a></li><li><a href="/coupons#fakes">Coupons that are fake</a></li></ul>
          <p className="fd-src">Sources, read {p.checked}: {p.sources.map(([n, h], i) => <span key={h}>{i > 0 && ", "}<a href={h} target="_blank" rel="nofollow noopener">{n}</a></span>)}. {site.name} is not {p.name} and does not speak for it. The pictures at the top were made with AI.</p></section>
      </main>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
