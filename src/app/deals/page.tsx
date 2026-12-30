import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "./deals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Calc from "./Calc";
import Areas from "./Areas";
import { generateContent } from "@/data/generate-content";
import { siteFromHeaders } from "@/lib/topic-page";
import { mockupOf } from "@/config/design-cfg";
import { dealsFor, pct, ranked, usd } from "@/lib/deals";
import { partnerLink, stateOffers } from "@/lib/cj";
import { bizHref, liveDeals } from "@/lib/directory";
import { DIR_CATEGORIES, catBySlug } from "@/lib/directory-categories";
import { PRODUCTS } from "@/lib/paid";

/** /deals: partner codes, tickets ranked by saving and coupons of local businesses. How to add a paper: src/lib/deals/types.ts */
export const dynamic = "force-dynamic";
const day = (d: string | Date) => new Date(d).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "America/New_York" });
const list = (x: string[]) => (x.length < 2 ? x.join("") : `${x.slice(0, -1).join(", ")} and ${x[x.length - 1]}`);

export async function generateMetadata(): Promise<Metadata> {
  const site = siteFromHeaders(), d = dealsFor(site.slug);
  if (!d) return {};
  const top = ranked(d)[0], title = `${site.state} Ticket Deals and Coupons, Checked and Ranked`, url = `https://${site.domain}/deals`;
  const description = `${top.name} for ${usd(top.now)} instead of ${usd(top.was || top.now)}. See which ${site.state} tickets and coupons really save money, and which discounts do not exist.`;
  return { title: { absolute: title }, description, alternates: { canonical: url }, openGraph: { title, description, url, images: [top.img] } };
}

export default async function DealsPage() {
  const site = siteFromHeaders(), d = dealsFor(site.slug);
  if (!d) notFound();
  const tickets = ranked(d), top = tickets[0], m = mockupOf(site.slug), url = `https://${site.domain}/deals`;
  const [hrefs, codes, local] = await Promise.all([
    Promise.all(tickets.map(async (t) => [t.id, await partnerLink(t.url, site.slug, "deals")] as const)),
    stateOffers({ site: site.slug, state: site.state, city: d.codes.city }).catch(() => []),
    liveDeals(site.slug, { limit: 60 }).catch(() => []),
  ]);
  const links = Object.fromEntries(hrefs), paid = codes.length > 0 || hrefs.some(([, l]) => l.rel.startsWith("sponsored"));
  const groupOf = (c: string) => catBySlug(c)?.group || "More businesses";
  const localBy = [...Array.from(new Set(DIR_CATEGORIES.map((c) => c.group as string))), "More businesses"].map((g) => [g, local.filter((x) => groupOf(x.category) === g)] as const).filter(([, x]) => x.length);
  const nCodes = codes.reduce((n, [, x]) => n + x.length, 0), price = usd(PRODUCTS.deal.cents / 100);
  const answer = `The biggest ${site.state} ticket saving we found is ${top.name}: ${usd(top.now)} per adult instead of ${usd(top.was || top.now)}, ${top.upTo ? "up to " : ""}${pct(top)}% less.`;
  const data = [
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["Home", `https://${site.domain}`], ["Deals and coupons", url]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) },
    { "@context": "https://schema.org", "@type": "ItemList", name: `${site.state} tickets ranked by saving`, itemListElement: tickets.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: `${t.name}: ${t.from ? "from " : ""}${usd(t.now)}`, url: `${url}#${t.id}` })) },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: d.faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    { "@context": "https://schema.org", "@type": "WebPage", name: `${site.state} ticket deals and coupons`, url, inLanguage: "en-US", dateModified: new Date(`${d.checked} 12:00 UTC`).toISOString().slice(0, 10), publisher: { "@type": "NewsMediaOrganization", name: site.name, url: `https://${site.domain}` } },
  ];
  return (
    <>
      <Header site={site} />
      <main className="fd noskim" style={{ "--ink": m?.ink || "#14213d", "--acc": m?.acc || site.accent || "#b91c1c" } as React.CSSProperties}>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
        <section className="fd-hero"><div className="fd-w">
          <div>
            <h1>{site.state} deals that really save money</h1>
            <p>{answer}</p>
            <small>Prices checked {d.checked}.{paid && ` Some links are affiliate links: ${site.name} may earn a commission if you buy through them, at no extra cost to you.`}</small>
          </div>
          {d.calc && <Calc calc={d.calc} links={links} />}
        </div></section>

        <nav className="fd-w fd-jump" aria-label="On this page">
          <a href="#tickets">Tickets</a><a href="#codes">Coupon codes</a><a href="#local">Local businesses</a>{d.myths && <a href="#myths">What does not exist</a>}<a href="#questions">Questions</a>
        </nav>

        <section id="tickets" className="fd-w">
          <h2>Tickets, biggest saving first</h2>
          <p className="fd-sub">Adult prices before tax. The crossed-out price is the box office or gate price the seller lists, so check the park&rsquo;s own site for a sale on your date. Commissions play no part in the order.</p>
          <Areas all={`All ${site.state}`} areas={d.areas}>
            <ol className="fd-list">{tickets.map((t) => (
              <li key={t.id} id={t.id} className={`fd-deal ${t.areas.map((a) => `a${a}`).join(" ")}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={t.img} alt={t.alt} width={600} height={400} loading="lazy" />
                <div className="fd-b">
                  <h3>{t.name}</h3>
                  <p className="fd-area">{list(t.areas.map((a) => d.areas[a]))}</p>
                  <p>{t.note}{t.guide && <> <a href={t.guide}>Read the guide</a></>}</p>
                </div>
                <div className="fd-stub">
                  {t.was && <s>{t.from && "from "}{usd(t.was)}</s>}
                  <b>{t.from && <small>from </small>}{usd(t.now)}</b>
                  <span>{t.was ? `${t.upTo ? "up to " : ""}${pct(t)}% less` : "No saving"}</span>
                  <a href={links[t.id].href} target="_blank" rel={links[t.id].rel} data-track="partner_offer">{t.cta}</a>
                </div>
              </li>
            ))}</ol>
          </Areas>
        </section>

        <section id="codes" className="fd-w">
          <h2>Coupon codes live now</h2>
          {nCodes ? <>
            <p className="fd-sub">Codes and offers our partners are running today, by type. An offer disappears when it ends.</p>
            {codes.map(([g, x]) => <div key={g} className="fd-group"><h3>{g}</h3><ul>{x.map((o) => (
              <li key={o.id}><div><b>{o.advertiser}</b><p>{o.title}</p>{o.ends_at && <small>Ends {day(o.ends_at)}</small>}</div>
                <div className="fd-go">{o.code && <code>{o.code}</code>}<a href={o.url} target="_blank" rel="sponsored nofollow noopener" data-track="partner_offer">Use this offer</a></div></li>
            ))}</ul></div>)}
          </> : <p className="fd-none"><b>No partner has a code running today.</b> We ask them every 6 hours. A code appears here only while it is live, so you never try an expired one from this page.</p>}
        </section>

        <section id="local" className="fd-w">
          <h2>Coupons from {site.state} businesses</h2>
          {localBy.length ? localBy.map(([g, x]) => <div key={g} className="fd-group"><h3>{g}</h3><ul>{x.map((o) => (
            <li key={o.id}><div><b>{o.title}</b><p><a href={bizHref({ slug: o.biz_slug })}>{o.biz_name}</a>, {o.city}</p>{o.details && <p>{o.details}</p>}<small>Ends {day(o.expires_at)}</small></div>
              <div className="fd-go">{o.code && <code>{o.code}</code>}<a href={`/directory/coupon/${o.id}`}>Open the coupon</a></div></li>
          ))}</ul></div>) : <p className="fd-none"><b>No local business has a coupon running today.</b> New ones appear here as soon as owners post them in our <a href="/directory">business directory</a>.</p>}
          <p className="fd-own"><b>Own a business?</b> Your first coupon, with a code from us, is free. A second one, or one with your own code, is {price} for up to 30 days. <a href="/directory/deal">Post a coupon</a></p>
        </section>

        {d.myths && <section id="myths" className="fd-myth"><div className="fd-w">
          <h2>Discounts that do not exist</h2>
          <p className="fd-sub">Do not lose time looking for these at {d.myths.who}. Its <a href={d.myths.source} target="_blank" rel="noopener">own website</a> says no.</p>
          <ul>{d.myths.items.map(([a, b]) => <li key={a}><b>{a}</b><span>{b}</span></li>)}</ul>
        </div></section>}

        <section id="questions" className="fd-w fd-faq">
          <h2>Questions people ask</h2>
          {d.faqs.map(([q, a], i) => <details key={q} open={i === 0}><summary>{q}</summary><p>{a}</p></details>)}
          <p className="fd-src">Prices from {d.sources.map(([n, u], i) => <span key={u}>{i > 0 && ", "}<a href={u} target="_blank" rel="nofollow noopener">{n}</a></span>)}, read on {d.checked}. Photos from Wikimedia Commons: {d.photos.map(([n, u], i) => <span key={u}>{i > 0 && "; "}<a href={u} target="_blank" rel="nofollow noopener">{n}</a></span>)}.</p>
        </section>
      </main>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
