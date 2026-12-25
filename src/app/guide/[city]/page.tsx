import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "../guide.css";
import { generateContent } from "@/data/generate-content";
import Footer from "@/components/Footer";
import DirBannerView from "@/components/directory/DirBannerView";
import TripPlanner from "@/components/city-guide/TripPlanner";
import AskCity from "@/components/city-guide/AskCity";
import Places from "@/components/city-guide/Places";
import { siteFromHeaders } from "@/lib/topic-page";
import { mockupOf, shade } from "@/config/design-cfg";
import { rightNow } from "@/lib/city-guides/now";
import { guideFor, partnerLinks, priceOf, usd, mapUrl, guideTopics } from "@/lib/city-guides";
import PartnerOffers from "@/components/PartnerOffers";
import { guideSponsor, guideBanners } from "@/lib/guide-ads";
import GuideAdView, { OpenSpot } from "@/components/city-guide/GuideAd";
import type { Row } from "@/lib/city-guides/types";
import { getForecastPeriods, getAirportStatus, getGasPrices, getAllStateAlerts } from "@/lib/local-data";
import { listBusinesses, liveDeals, bizHref } from "@/lib/directory";
import { getTagArticles } from "@/lib/category-data";
import { DIR_CATEGORIES } from "@/lib/directory-categories";
import { storyHref } from "@/lib/related-stories";

/** /guide/{city}: the city guide, a product of its own on the paper's address, with its own name, menu and look. */
export const dynamic = "force-dynamic";

const load = (city: string) => { const site = siteFromHeaders(); return { site, g: guideFor(site.slug, city) }; };

export async function generateMetadata({ params }: { params: { city: string } }): Promise<Metadata> {
  const { site, g } = load(params.city);
  if (!g) return {};
  const title = `Things to Do in ${g.name}, ${g.abbr}: Prices, Day Plans and City Info`;
  const description = `${g.name} Express Guide: a free ${g.name}, ${g.state} guide with an AI trip planner, checked prices and hours, free things to do, transport and city hall numbers.`;
  const url = `https://${site.domain}/guide/${g.slug}`;
  return {
    title: { absolute: title }, description, alternates: { canonical: url },
    openGraph: { title, description, url, images: [`https://${site.domain}/guide/${g.slug}/hero.webp`] },
    robots: g.published ? undefined : { index: false, follow: false },
  };
}

const tel = (v: string) => (/^\(?\d{3}\)?[ -]?\d{3}-\d{4}$|^911$/.test(v) ? `tel:${v.replace(/\D/g, "")}` : null);
const Rows = ({ rows }: { rows: Row[] }) => (
  <dl className="cg-rows">
    {rows.map(([label, value, note, url]) => (
      <div key={label}>
        <dt><a href={url} target="_blank" rel="noopener">{label}</a></dt>
        <dd>{tel(value) ? <a href={tel(value)!}>{value}</a> : value}</dd>
        <dd className="cg-small" style={{ font: "inherit", fontSize: 14.5 }}>{note}</dd>
      </div>
    ))}
  </dl>
);
// eslint-disable-next-line @next/next/no-img-element
const Icon = ({ n }: { n: string }) => <img src={`/guide/icons/${n}.webp`} alt="" width={76} height={76} loading="lazy" />;
const soft = <T,>(p: Promise<T>, ms = 5000): Promise<T | null> => Promise.race([p.catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), ms))]);

export default async function CityGuidePage({ params }: { params: { city: string } }) {
  const { site, g } = load(params.city);
  if (!g) notFound();
  const m = mockupOf(site.slug), ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  const [fc, air, gas, alerts, deals, hotels, eats, news, sponsor, ads] = await Promise.all([
    soft(getForecastPeriods(g.name, g.lat, g.lon)), soft(getAirportStatus([g.airport])), soft(getGasPrices(g.state)), soft(getAllStateAlerts(g.abbr)),
    soft(liveDeals(site.slug, { city: g.slug, limit: 6 })), soft(listBusinesses(site.slug, { city: g.slug, category: "hotels", limit: 8 })),
    soft(listBusinesses(site.slug, { city: g.slug, category: "restaurants", limit: 8 })), soft(getTagArticles(site.slug, g.name)), soft(guideSponsor(site.slug, g.slug)), soft(guideBanners(site.slug, g.slug, 2)),
  ]);
  const picks = rightNow(g, `${fc?.[0]?.short || ""}`, fc?.[0]?.temp);
  const now = fc?.[0], next = fc?.[1], port = air?.[0], reg = gas?.grades?.[0];
  const local = (alerts || []).filter((a) => a.area.includes(g.county));
  const partners = partnerLinks(g.name, g.state), tours = partners.filter((p) => p.kind === "tours"), stay = partners.filter((p) => p.kind === "stay");
  const url = `https://${site.domain}/guide/${g.slug}`;
  const find = (id: string) => g.places.find((p) => p.id === id)!;
  const cat = (s: string) => DIR_CATEGORIES.find((c) => c.slug === s)!;
  const ld = [
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["Home", `https://${site.domain}`], [`${g.name} Guide`, url]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: g.faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    { "@context": "https://schema.org", "@type": "ItemList", name: `Things to do in ${g.name}`, itemListElement: g.places.map((p, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": "TouristAttraction", name: p.name, description: p.text, url: p.url, isAccessibleForFree: p.adult === null ? undefined : p.adult === 0 } })) },
  ];
  const Partner = ({ items }: { items: typeof partners }) => items.length ? (
    <p className="cg-partner">{items.map((p) => <a key={p.href} href={p.href} target="_blank" rel="sponsored nofollow noopener" data-track="guide_partner">{p.label}</a>)} <span className="cg-small">Partner link: if you book, we may earn a commission, at no extra cost to you.</span></p>
  ) : null;

  return (
    <div className="cg" style={{ "--ink": ink, "--acc": acc, "--acc-dark": shade(acc, 0.24) } as React.CSSProperties}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <header className="cg-top">
        <div>
          <div className="cg-brand"><a href={`/guide/${g.slug}`} style={{ textDecoration: "none" }}><b>{g.name} Express Guide</b></a><span className="cg-by">by <a href="/">{site.name}</a></span></div>
          <nav className="cg-menu" aria-label={`${g.name} guide`}>
            {[["plan", "Plan my trip"], ["see", "Things to do"], ["eat", "Eat"], ["stay", "Stay"], ["around", "Getting around"], ["deals", "Deals"], ["city-hall", "City Hall"], ["ask", `Ask ${g.name}`]].map(([id, l]) => <a key={id} href={`#${id}`}>{l}</a>)}
          </nav>
        </div>
      </header>
      {site.slug === "florida-express" && <p className="cg-aff">Some links in this guide are affiliate links. We may earn a commission if you buy or book.</p>}
      <main>
        <div className="cg-printable">
          <TripPlanner city={g.slug} name={g.name}>
            <picture>
              <source media="(max-width: 640px)" srcSet={`/guide/${g.slug}/hero_m.webp`} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/guide/${g.slug}/hero.webp`} alt={`Illustration of ${g.name}`} width={1536} height={1024} fetchPriority="high" />
            </picture>
            <div className="cg-title"><h1>{g.name}<small>Express Guide</small></h1><p>Tell us when you&apos;re coming. Get a day that works.</p></div>
          </TripPlanner>
        </div>

        <section id="today" className="cg-wrap">
          {sponsor && <div style={{ marginBottom: 44 }}><GuideAdView ad={sponsor} sponsor guide={g.name} /></div>}
          <h2>Today in {g.name}</h2>
          {local[0] && <a className="cg-alert" href="/alerts">{local[0].event} for {g.county} County. Read the official alert</a>}
          <div className="cg-today">
            {now && <div className="cg-med"><Icon n="weather" /><p><b>{now.temp}°{now.unit}</b>{now.name}: {now.short}.{next && ` ${next.name}: ${next.temp}°, ${next.short.toLowerCase()}.`}</p></div>}
            {port && <div className="cg-med"><Icon n="airport" /><p><b>{port.delays.length ? "Airport delays" : "No airport delays"}</b>{port.delays.length ? port.delays.map((d) => `${d.kind}: ${d.reason}`).join("; ") : `The FAA lists none for ${port.code} right now.`}</p></div>}
            {g.events[0] && <div className="cg-med"><Icon n="events" /><p><b>{g.events[0][0]}</b><a href={g.events[0][3]} target="_blank" rel="noopener">{g.events[0][1]}</a>. {g.events[0][2]}</p></div>}
            {picks.map((x) => <div key={x.name} className="cg-med"><Icon n="trip" /><p><b>Good right now</b><a href={`#${x.id}`}>{x.name}</a>. {x.why}</p></div>)}
            {reg && <div className="cg-med"><Icon n="trip" /><p><b>${reg.price.toFixed(2)} a gallon</b>Average for regular gas in {gas!.area}, week of {gas!.week}.</p></div>}
          </div>
          <DirBannerView site={site.slug} city={g.slug} acc={acc} className="mt-8" />
        </section>

        {g.landmarks && (
          <section className="cg-wrap">
            <div className="cg-snap">
              <div><h2>What am I looking at?</h2><p>Take a photo of a building, a statue, a dish or a bird. The guide tells you what it is and reads the story out loud. {g.landmarks.length} places in town also hide a pirate coin.</p></div>
              <a className="cg-big" href={`/guide/${g.slug}/explore`}>Open the photo guide</a>
            </div>
          </section>
        )}
        {!!guideTopics(g).length && (
          <nav className="cg-wrap cg-topics" aria-label={`${g.name} pages`} style={{ paddingTop: 40 }}>
            {guideTopics(g).map((t) => <a key={t.slug} href={`/guide/${g.slug}/${t.slug}`}><b>{t.label}</b>{t.about.replace(/^./, (x) => x.toUpperCase())}</a>)}
          </nav>
        )}
        <section id="see" className="cg-wrap">
          <h2>Things to do in {g.name}, with prices</h2>
          <p className="cg-lead">Every price shown was read on the official page on {g.checked}. Where a price changes by date, we say so.</p>
          <Places items={g.places.map((p) => ({
            id: p.id, name: p.name, price: priceOf(p), child: p.child ? `Kids ${usd(p.child)}${p.childNote ? `, ${p.childNote}` : ""}` : p.childNote ? `Kids: ${p.childNote}` : "",
            hours: p.hours, text: p.text, url: p.url, map: mapUrl(`${p.name} ${p.address || ""} ${g.name} ${g.abbr}`), tags: p.tags, img: p.photo?.src, credit: p.photo?.credit, creditUrl: p.photo?.url,
          }))} />
          <Partner items={tours} />
          <h3 style={{ marginTop: 34 }}>No time to choose?</h3>
          <ul className="cg-ready">
            {g.plans.map((p) => {
              const s = p.ids.map(find), total = s.reduce((n, x) => n + (x.adult || 0), 0);
              return <li key={p.title}><h3>{p.title}</h3><span><b className="cg-band">{total ? `${s.some((x) => x.from) ? "from " : ""}${usd(total)} per adult` : "Free"}</b></span><ol>{s.map((x) => <li key={x.id} style={{ display: "list-item" }}><a href={`#${x.id}`}>{x.name}</a></li>)}</ol><p className="cg-small">{p.who}. {p.note}</p></li>;
            })}
          </ul>
        </section>

        <div className="cg-wrap" style={{ paddingTop: 0 }}>{ads?.[0] ? <GuideAdView ad={ads[0]} guide={g.name} /> : <OpenSpot guide={g.name} slug={g.slug} />}</div>

        {g.climate && (
          <section id="when" className="cg-wrap">
            <h2>Best time to visit {g.name}</h2>
            <p style={{ maxWidth: 720, marginTop: 10 }}>{g.climate.best}</p>
            <div className="cg-months" role="list">
              {g.climate.months.map(([hi, lo, rain], i) => (
                <div key={i} role="listitem"><b>{"Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")[i]}</b><i style={{ height: `${Math.round(rain * 9)}px` }} aria-hidden /><span>{hi}° / {lo}°</span><span>{rain} in rain</span></div>
              ))}
            </div>
            <p className="cg-small" style={{ marginTop: 10 }}>Normal daily high and low and monthly rain, 1991–2020, at the airport. <a href={g.climate.url} target="_blank" rel="noopener">National Weather Service</a></p>
          </section>
        )}

        <section id="areas" className="cg-wrap">
          <h2>Where things are</h2>
          <ul className="cg-areas">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {g.areas.map((a) => <li key={a.id}><img src={`/guide/${g.slug}/${a.id}.webp`} alt="" loading="lazy" width={640} height={960} /><h3>{a.name}</h3><p>{a.text}</p></li>)}
          </ul>
        </section>

        <div className="cg-wrap cg-two">
          <section id="eat">
            <div className="cg-head"><Icon n="eat" /><h2>Where to eat</h2></div>
            {!!eats?.length && <ul className="cg-list">{eats.map((b) => <li key={b.id}><a href={bizHref(b)}>{b.name}</a>{b.tier !== "free" && <em className="cg-feat">★ Featured</em>}<p className="cg-small">{[b.address, b.phone].filter(Boolean).join(", ")}</p></li>)}</ul>}
            <div className="cg-links">{["restaurants", "coffee-shops", "bakeries", "bbq", "breweries", "bars"].map((c) => <a key={c} href={`/directory/${g.slug}/${c}`}>{cat(c).name}</a>)}</div>
          </section>
          <section id="stay">
            <div className="cg-head"><Icon n="stay" /><h2>Where to stay</h2></div>
            {!!hotels?.length && <ul className="cg-list">{hotels.map((b) => <li key={b.id}><a href={bizHref(b)}>{b.name}</a>{b.tier !== "free" && <em className="cg-feat">★ Featured</em>}<p className="cg-small">{[b.address, b.phone].filter(Boolean).join(", ")}</p></li>)}</ul>}
            {site.slug === "florida-express" && g.slug === "tampa" && <p className="cg-partner noskim"><a href="https://sovrn.co/13n2po4" target="_blank" rel="sponsored nofollow noopener">See hotels in Tampa on Booking.com</a> <small>Affiliate link: we may earn a commission if you book, at no extra cost to you.</small></p>}
            <Partner items={stay} />
            <div className="cg-links">{["hotels", "bed-and-breakfasts", "car-rental"].map((c) => <a key={c} href={`/directory/${g.slug}/${c}`}>{cat(c).name}</a>)}</div>
          </section>
        </div>

        <section id="around" className="cg-dark">
          <div className="cg-wrap">
            <div className="cg-head"><Icon n="streetcar" /><h2>Getting around {g.name}</h2></div>
            <div className="cg-two">
              <Rows rows={g.transport} />
              <div>
                <h3>What catches visitors out</h3>
                <ul style={{ marginTop: 14, display: "grid", gap: 16 }}>{g.traps.map(([t, x]) => <li key={t}><b>{t}</b><p>{x}</p></li>)}</ul>
              </div>
            </div>
          </div>
        </section>

        <section id="deals" className="cg-wrap">
          <div className="cg-head"><Icon n="deals" /><h2>{g.name} deals</h2></div>
          {deals?.length ? (
            <div className="cg-two">{deals.map((d) => <article key={d.id} className="cg-ticket"><h3>{d.title}</h3><p><a href={`/directory/listing/${d.biz_slug}`}>{d.biz_name}</a></p>{d.details && <p className="cg-small">{d.details}</p>}<p style={{ marginTop: 8 }}><a href={`/directory/coupon/${d.id}`}><b>Open the coupon</b></a></p></article>)}</div>
          ) : <p className="cg-lead">No {g.name} business has a live coupon today. Own one? <a href="/directory/deal"><b>Post a coupon free</b></a> and it shows here and in the directory.</p>}
          <Partner items={tours} />
          <PartnerOffers site={site.slug} state={g.state} city={g.name} citySlug={g.slug} page="guide-deals" />
          {ads?.[1] && <GuideAdView ad={ads[1]} guide={g.name} />}
        </section>

        <section id="city-hall" className="cg-wrap">
          <div className="cg-head"><Icon n="cityhall" /><h2>City Hall and who to call</h2></div>
          <div className="cg-two">
            <Rows rows={g.cityHall} />
            <div>
              <h3 className="cg-head"><Icon n="health" />Emergencies and storms</h3><Rows rows={g.emergency} />
            </div>
          </div>
        </section>

        <section id="living" className="cg-wrap">
          <div className="cg-head"><Icon n="school" /><h2>Living in {g.name}</h2></div>
          <div className="cg-stats">{g.stats.map(([n, l, s]) => <p key={l}><b>{n}</b>{l}<span className="cg-small" style={{ display: "block" }}>{s}</span></p>)}</div>
          <p className="cg-small" style={{ marginTop: 10 }}>Source: <a href={g.statsUrl} target="_blank" rel="noopener">U.S. Census Bureau</a>.</p>
          <div className="cg-two">
            <Rows rows={g.living} />
            {!!news?.articles.length && <div><h3>Latest {g.name} news</h3><ul className="cg-list">{news.articles.slice(0, 5).map((a) => <li key={a.slug}><a href={storyHref(a)}>{a.title}</a></li>)}</ul></div>}
          </div>
        </section>

        <section id="ask" className="cg-dark">
          <div className="cg-wrap">
            <div className="cg-head"><Icon n="ask" /><h2>Ask {g.name}</h2></div>
            <p className="cg-lead">Type or speak. Answers come from the checked facts in this guide and from our business directory. If we don&apos;t know, it says so and tells you who to call.</p>
            <AskCity city={g.slug} name={g.name} chips={["What can I do for free with kids?", "How do I get from the airport to downtown?", "My trash wasn't picked up. Who do I call?", "Where can I get coffee?"]} />
            {sponsor && <GuideAdView ad={sponsor} sponsor guide={g.name} />}
          </div>
        </section>

        <section id="faq" className="cg-wrap cg-faq">
          <h2>Quick answers</h2>
          <div style={{ marginTop: 18 }}>{g.faqs.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
        </section>
        <section className="cg-wrap" style={{ paddingBottom: 72 }}>
          <p className="cg-partner"><b>Run a business in {g.name}?</b> <a href="/directory/join">List it free</a> and visitors using this guide can find it, <a href="/directory/for-owners">be featured in the lists</a>, or <a href={`/guide/${g.slug}/advertise`}>advertise in this guide</a> from $19.</p>
          <p className="cg-small" style={{ marginTop: 14 }}>Checked {g.checked}. The illustrations are drawings made with AI, not photos of the places. Paid spots are marked Sponsored, Featured or Partner link.</p>
        </section>
      </main>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </div>
  );
}
