import { sized } from "@/lib/pic-size";
import CopyCode from "@/components/deals/CopyCode";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "./deals.css";
import "../worth-it/worth-it.css";
import "../coupons/coupons.css";
import Rise from "@/components/deals/Rise";
import DealsNav from "@/components/deals/DealsNav";
import { Signup } from "@/components/deals/Fx";
import Footer from "@/components/Footer";
import Calc from "./Calc";
import Areas from "./Areas";
import Votes from "./Votes";
import { generateContent } from "@/data/generate-content";
import { siteFromHeaders } from "@/lib/topic-page";
import { dealsTheme } from "@/lib/deals/theme";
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
  const top = ranked(d)[0], title = d.title, url = `https://${site.domain}/deals`;
  const description = `Compare gate, online and pass prices, resident and military discounts, and coupons live now. Top saving: ${top.name.split(",")[0]}, ${usd(top.now)}.`;
  return { title: { absolute: title }, description, alternates: { canonical: url }, openGraph: { title, description, url, images: [top.img] }, twitter: { card: "summary_large_image", title, description, images: [top.img] } };
}

export default async function DealsPage() {
  const site = siteFromHeaders(), d = dealsFor(site.slug);
  if (!d) notFound();
  const tickets = ranked(d), top = tickets[0], url = `https://${site.domain}/deals`;
  const [hrefs, codes, local] = await Promise.all([
    Promise.all(tickets.map(async (t) => [t.id, await partnerLink(t.url, site.slug, "deals")] as const)),
    stateOffers({ site: site.slug, state: site.state, city: d.codes.city }).catch(() => []),
    liveDeals(site.slug, { limit: 60 }).catch(() => []),
  ]);
  const partnerLinks = Object.fromEntries(tickets.map((t) => [t.url, Object.fromEntries(hrefs)[t.id]]));
  const links = Object.fromEntries(hrefs), paid = codes.length > 0 || hrefs.some(([, l]) => l.rel.startsWith("sponsored"));
  const groupOf = (c: string) => catBySlug(c)?.group || "More businesses";
  const localBy = [...Array.from(new Set(DIR_CATEGORIES.map((c) => c.group as string))), "More businesses"].map((g) => [g, local.filter((x) => groupOf(x.category) === g)] as const).filter(([, x]) => x.length);
  const nCodes = codes.reduce((n, [, x]) => n + x.length, 0), price = usd(PRODUCTS.deal.cents / 100);
  const answer = `The biggest ${site.state} ticket saving we found is ${top.name}: ${usd(top.now)} per adult instead of ${usd(top.was || top.now)} at the gate, ${top.upTo ? "up to " : ""}${pct(top)}% less.`;
  const data = [
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["Home", `https://${site.domain}`], ["Deals and coupons", url]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) },
    { "@context": "https://schema.org", "@type": "ItemList", name: `${site.state} tickets ranked by saving`, itemListElement: tickets.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: `${t.name}: ${t.from ? "from " : ""}${usd(t.now)}`, url: `${url}#${t.id}` })) },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: d.faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    { "@context": "https://schema.org", "@type": "WebPage", name: `${site.state} ticket deals and coupons`, url, inLanguage: "en-US", dateModified: new Date(`${d.checked} 12:00 UTC`).toISOString().slice(0, 10), publisher: { "@type": "NewsMediaOrganization", name: site.name, url: `https://${site.domain}` } },
  ];
  return (
    <>
      <DealsNav site={site} on="deals" />
      <main className="fd noskim" style={dealsTheme(site)}>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
        {d.hero && <><link rel="preload" as="image" href={`${d.hero}-m.webp`} media="(max-width:820px)" fetchPriority="high" /><link rel="preload" as="image" href={`${d.hero}.webp`} media="(min-width:821px)" fetchPriority="high" /></>}
        <section className={`fd-hero ${d.hero ? "pic" : ""}`} style={d.hero ? ({ "--pic": `url(${d.hero}.webp)`, "--picm": `url(${d.hero}-m.webp)` } as React.CSSProperties) : undefined}><div className="fd-w">
          <div>
            <h1><Rise text={d.title} /></h1>
            <p>{answer}</p>
            <small>Prices checked {d.checked}.{paid && ` Some links are affiliate links: ${site.name} may earn a commission if you buy through them, at no extra cost to you.`}</small>
          </div>
          {d.calc && <Calc calc={d.calc} links={links} />}
        </div></section>

        <nav className="fd-w fd-jump" aria-label="On this page">
          <a href="#tickets">Tickets</a><a href="#prices">Prices compared</a><a href="#who">Resident and military</a><a href="#codes">Coupon codes</a><a href="#local">Local businesses</a>{d.myths && <a href="#myths">What does not exist</a>}<a href="#questions">Questions</a>
        </nav>

        <section id="tickets" className="fd-w">
          <h2>Tickets, biggest saving first</h2>
          <p className="fd-sub">Adult prices before tax. The crossed-out price is the box office or gate price the seller lists, so compare it with the park&rsquo;s own online price in the <a href="#prices">table below</a>. Commissions play no part in the order.</p>
          <Areas all={`All ${site.state}`} areas={d.areas}>
            <ol className="fd-list">{tickets.map((t) => (
              <li key={t.id} id={t.id} className={`fd-deal ${t.areas.map((a) => `a${a}`).join(" ")}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={sized(t.img, 900)} alt={t.alt} width={600} height={400} loading="lazy" />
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

        <section id="prices" className="fd-w">
          <h2>Gate, online or pass: one-day prices</h2>
          <p className="fd-sub">{d.prices.note} Read on {d.checked}.</p>
          <div className="fd-table"><table>
            <thead><tr><th scope="col">Park</th><th scope="col">At the gate</th><th scope="col">Its own site</th><th scope="col">{d.prices.partner}</th><th scope="col">Cheapest</th></tr></thead>
            <tbody>{d.prices.rows.map((r) => { const l = r.partner[1] ? partnerLinks[r.partner[1]] : null; return (
              <tr key={r.name}><th scope="row">{r.name}</th><td data-l="At the gate">{r.gate}</td>
                <td data-l="Its own site"><a href={r.own[1]} target="_blank" rel="nofollow noopener">{r.own[0]}</a></td>
                <td data-l={d.prices.partner}>{l ? <a href={l.href} target="_blank" rel={l.rel} data-track="partner_offer">{r.partner[0]}</a> : r.partner[0]}</td>
                <td data-l="Cheapest">{r.best}</td></tr>); })}</tbody>
          </table></div>
        </section>

        <section id="who" className="fd-w">
          <h2>{d.who.title}</h2>
          <p className="fd-sub">{d.who.intro}</p>
          <ul className="fd-who">{d.who.rows.map((r) => <li key={r.who + r.place}><b>{r.who}</b><p>{r.place}: {r.offer} <a href={r.source} target="_blank" rel="nofollow noopener">Official page</a></p></li>)}</ul>
        </section>

        <section id="codes" className="fd-w">
          <h2>Coupon codes live now</h2>
          {nCodes ? <>
            <p className="fd-sub">Codes and offers our partners are running today, by type. An offer disappears when it ends.</p>
            {codes.map(([g, x]) => <div key={g} className="fd-group"><h3>{g}</h3><ul>{x.map((o) => (
              <li key={o.id}><div><b>{o.advertiser}</b><p>{o.title}</p>{o.ends_at && <small>Ends {day(o.ends_at)}</small>}<Votes id={o.id} worked={o.worked} failed={o.failed} last={o.last_ok ? day(o.last_ok) : null} /></div>
                <div className="fd-go">{o.code && <CopyCode code={o.code} href={o.url} rel="sponsored nofollow noopener" />}<a href={o.url} target="_blank" rel="sponsored nofollow noopener" data-track="partner_offer">Use this offer</a></div></li>
            ))}</ul></div>)}
          </> : <p className="fd-none"><b>No partner has a code running today.</b> We ask them every 6 hours. A code appears here only while it is live, so you never try an expired one from this page.</p>}
        </section>

        <section id="local" className="fd-w">
          <h2>Coupons from {site.state} businesses</h2>
          {localBy.length ? localBy.map(([g, x]) => <div key={g} className="fd-group"><h3>{g}</h3><ul>{x.map((o) => (
            <li key={o.id}><div><b>{o.title}</b><p><a href={bizHref({ slug: o.biz_slug })}>{o.biz_name}</a>, {o.city}</p>{o.details && <p>{o.details}</p>}<small>Ends {day(o.expires_at)}</small></div>
              <div className="fd-go">{o.code && <CopyCode code={o.code} />}<a href={`/directory/coupon/${o.id}`}>Open the coupon</a></div></li>
          ))}</ul></div>) : <p className="fd-none"><b>No local business has a coupon running today.</b> New ones appear here as soon as owners post them in our <a href="/directory">business directory</a>.</p>}
          <p className="fd-own"><b>Own a business?</b> Your first coupon, with a code from us, is free. A second one, or one with your own code, is {price} for up to 30 days. <a href="/directory/deal">Post a coupon</a></p>
        </section>

        <Signup title="Hear about the next price drop" text={`The ${site.name} morning email brings the day’s ${site.state} news and a link to today’s coupons.`} />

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
