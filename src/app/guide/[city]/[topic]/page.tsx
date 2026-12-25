import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "../../guide.css";
import Footer from "@/components/Footer";
import GuideAdView, { OpenSpot } from "@/components/city-guide/GuideAd";
import { generateContent } from "@/data/generate-content";
import { siteFromHeaders } from "@/lib/topic-page";
import { mockupOf, shade } from "@/config/design-cfg";
import { closedOn, guideFor, guideTopics, mapUrl, partnerLinks, priceOf, usd } from "@/lib/city-guides";
import type { CityGuide, Row } from "@/lib/city-guides/types";
import { cityEvents, dateLabel, rangeLabel, sortWeekend, todayIn, weekendOf, type CityEvent } from "@/lib/city-guides/weekend";
import { guideBanners, guideSponsor } from "@/lib/guide-ads";
import { getForecastPeriods } from "@/lib/local-data";

/** Pages of a city guide built on one search each: this-weekend, free, cruise-parking. */
export const dynamic = "force-dynamic";
const load = (p: { city: string; topic: string }) => {
  const site = siteFromHeaders(), g = guideFor(site.slug, p.city), topic = g?.published ? guideTopics(g).find((t) => t.slug === p.topic) : undefined;
  return { site, g, topic };
};
const weekend = () => weekendOf(todayIn("America/New_York"));

function head(g: CityGuide, slug: string) {
  const range = rangeLabel(weekend());
  if (slug === "this-weekend") return {
    title: `Things to Do in ${g.name} This Weekend: ${range}`,
    description: `${g.name} events this weekend, ${range}: what is on Friday, Saturday and Sunday from the official calendar, the forecast, free ideas and which attractions are open.`,
    h1: `Things to do in ${g.name} this weekend`, small: range,
    intro: `Events by day from the official ${g.calendar!.name} calendar, plus what is open and what is free. Times and tickets are on each event's page.`, img: "hero",
  };
  if (slug === "free") return {
    title: `Free Things to Do in ${g.name}, ${g.abbr}: Parks, Museums and Free Days`,
    description: `Free things to do in ${g.name}, checked on official pages: the Riverwalk, the free streetcar, a free museum, splash pads, manatees in winter, and the days when paid museums cost less.`,
    h1: `Free things to do in ${g.name}`, small: "Checked on the official pages",
    intro: "Places that cost nothing, museums that are free or cheap on the right day, and the ones people call free that are not.", img: "ybor",
  };
  return {
    title: `${g.name} Cruise Port Parking: Garage, Nearby Lots and Prices`,
    description: `Where to park for a cruise from ${g.cruise!.port}: the official garage address, prices listed by nearby lots for 4, 5, 7 and 14 nights, terminals, valet, and who parks free.`,
    h1: `${g.name} cruise port parking`, small: g.cruise!.port,
    intro: g.cruise!.answer, img: "downtown",
  };
}

export async function generateMetadata({ params }: { params: { city: string; topic: string } }): Promise<Metadata> {
  const { site, g, topic } = load(params);
  if (!g || !topic) return {};
  const h = head(g, topic.slug), url = `https://${site.domain}/guide/${g.slug}/${topic.slug}`;
  return { title: { absolute: h.title }, description: h.description, alternates: { canonical: url }, openGraph: { title: h.title, description: h.description, url, images: [`https://${site.domain}/guide/${g.slug}/hero.webp`] } };
}

const Rows = ({ rows }: { rows: Row[] }) => (
  <dl className="cg-rows">
    {rows.map(([label, value, note, url]) => (
      <div key={label}><dt><a href={url} target="_blank" rel="noopener">{label}</a></dt><dd>{value}</dd><dd className="cg-small" style={{ font: "inherit", fontSize: 15.5 }}>{note}</dd></div>
    ))}
  </dl>
);
const Faq = ({ faqs }: { faqs: Array<[string, string]> }) => (
  <section className="cg-wrap cg-faq"><h2>Quick answers</h2><div style={{ marginTop: 18 }}>{faqs.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>
);
const EventItem = ({ e, when }: { e: CityEvent; when?: string }) => (
  <li><a href={e.url} target="_blank" rel="noopener">{e.name}</a><p>{when && <><b>{when}</b><br /></>}{[e.venue, e.town].filter(Boolean).join(", ")}{e.address && <> (<a href={mapUrl(`${e.venue} ${e.address} ${e.town}`)} target="_blank" rel="noopener" style={{ font: "inherit", textDecoration: "underline" }}>map</a>)</>}</p></li>
);

export default async function GuideTopicPage({ params }: { params: { city: string; topic: string } }) {
  const { site, g, topic } = load(params);
  if (!g || !topic) notFound();
  const m = mockupOf(site.slug), ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  const base = `https://${site.domain}`, path = `/guide/${g.slug}`, h = head(g, topic.slug), w = weekend(), today = todayIn("America/New_York");
  const isWeekend = topic.slug === "this-weekend";
  const [sponsor, ads, list, fc] = await Promise.all([
    guideSponsor(site.slug, g.slug).catch(() => null), guideBanners(site.slug, g.slug, 1).catch(() => []),
    isWeekend ? cityEvents(g) : Promise.resolve([]), isWeekend ? getForecastPeriods(g.name, g.lat, g.lon).catch(() => null) : Promise.resolve(null),
  ]);
  const s = sortWeekend(list.filter((e) => e.end >= today), w);
  const free = g.places.filter((p) => p.adult === 0);
  const partners = partnerLinks(g.name, g.state).filter((p) => (topic.slug === "cruise-parking" ? p.kind === "stay" : p.kind === "tours"));
  const range = rangeLabel(w), dayNames = w.map((d) => dateLabel(d, { weekday: "long" }));
  const named = s.byDay.flatMap((l, i) => l.slice(0, 2).map((e) => `${e.name} (${dayNames[i]}, ${e.venue})`)).slice(0, 5);
  const faqs: Array<[string, string]> = isWeekend ? [
    ...(named.length ? [[`What is happening in ${g.name} this weekend?`, `For ${range}, the ${g.calendar!.name} calendar lists ${named.join("; ")}${s.running.length ? `, and ${s.running.length} more that run over several days` : ""}.`] as [string, string]] : []),
    [`What is free in ${g.name} this weekend?`, `${free.filter((p) => !closedOn(p, w[1]) || !closedOn(p, w[2])).map((p) => p.name).join(", ")}${(g.weekly || []).map((x) => ` and the ${x.name}`).join("")}.`],
    [`Which ${g.name} attractions are open on Sunday?`, `On ${dateLabel(w[2])}: ${g.places.filter((p) => !closedOn(p, w[2])).map((p) => p.name).join(", ")}. Check the hours for that day before you go.`],
    [`What can you do in ${g.name} if it rains?`, `${g.places.filter((p) => p.tags.includes("rain") && !closedOn(p, w[1])).map((p) => p.name).join(", ")} are indoors or under a roof and open on Saturday.`],
  ] : topic.slug === "free" ? g.free!.faqs : g.cruise!.faqs;
  const items = isWeekend ? [...s.byDay.flat(), ...s.running].map((e) => ({ name: e.name, url: e.url }))
    : topic.slug === "free" ? [...free.map((p) => ({ name: p.name, url: p.url })), ...g.free!.more.map((r) => ({ name: r[0], url: r[3] }))] : [];
  const ld = [
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["Home", base], [`${g.name} Guide`, base + path], [topic.label, `${base}${path}/${topic.slug}`]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    ...(items.length ? [{ "@context": "https://schema.org", "@type": "ItemList", name: h.h1, itemListElement: items.map((x, i) => ({ "@type": "ListItem", position: i + 1, ...x })) }] : []),
  ];
  const ad = <div className="cg-wrap" style={{ paddingTop: 20 }}>{sponsor ? <GuideAdView ad={sponsor} sponsor guide={g.name} /> : ads[0] ? <GuideAdView ad={ads[0]} guide={g.name} /> : <OpenSpot guide={g.name} slug={g.slug} />}</div>;
  const span = (e: CityEvent) => (s.series(e) ? `Some dates until ${dateLabel(e.end, { month: "long", day: "numeric" })}. Check the day` : `${dateLabel(e.start, { weekday: "short", month: "short", day: "numeric" })} to ${dateLabel(e.end, { weekday: "short", month: "short", day: "numeric" })}`);
  const c = g.cruise;

  return (
    <div className="cg" style={{ "--ink": ink, "--acc": acc, "--acc-dark": shade(acc, 0.24) } as React.CSSProperties}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <header className="cg-top"><div>
        <div className="cg-brand"><a href={path} style={{ textDecoration: "none" }}><b>{g.name} Express Guide</b></a><span className="cg-by">by <a href="/">{site.name}</a></span></div>
        <nav className="cg-menu" aria-label={`${g.name} guide`}>
          <a href={path}>The guide</a>
          {guideTopics(g).map((t) => <a key={t.slug} href={`${path}/${t.slug}`} aria-current={t.slug === topic.slug ? "page" : undefined}>{t.menu}</a>)}
          <a href={`${path}#plan`}>Plan my trip</a>
        </nav>
      </div></header>
      <main>
        <div className="cg-sub">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/guide/${g.slug}/${h.img}.webp`} alt="" width={1536} height={1024} fetchPriority="high" />
          <div><h1>{h.h1}<small>{h.small}</small></h1><p>{h.intro}</p></div>
        </div>

        {isWeekend && <>
          <section className="cg-wrap">
            <div className="cg-dayscols">
              {w.map((d, i) => {
                const f = fc?.find((x) => x.isDay && x.name === (d === today ? "Today" : dayNames[i])) || (d === today ? fc?.find((x) => /^(This Afternoon|Tonight)$/.test(x.name)) : undefined);
                const weekly = (g.weekly || []).filter((x) => x.day === new Date(`${d}T12:00:00Z`).getUTCDay());
                return (
                  <div key={d}>
                    <h2>{dayNames[i]}<small>{dateLabel(d, { month: "long", day: "numeric" })}{f && d >= today ? `. ${f.isDay ? "" : "Tonight "}${f.temp}°${f.unit}, ${f.short.toLowerCase()}` : ""}</small></h2>
                    <ul className="cg-list">
                      {s.byDay[i].map((e) => <EventItem key={e.url} e={e} />)}
                      {weekly.map((x) => <li key={x.name}><a href={x.url} target="_blank" rel="noopener">{x.name}</a><p><b>{x.when}</b><br />{x.text}</p></li>)}
                      {!s.byDay[i].length && !weekly.length && <li><p>{d < today ? "This day has passed." : "No one-day event is listed. See what runs all weekend and what is open below."}</p></li>}
                    </ul>
                  </div>
                );
              })}
            </div>
            <p className="cg-small" style={{ marginTop: 14 }}>Events: <a href={g.calendar!.url} target="_blank" rel="noopener">{g.calendar!.name}</a>, read several times a day. Forecast: National Weather Service. Confirm with the organizer before you go.</p>
          </section>
          {ad}
          {!!s.running.length && <section className="cg-wrap"><h2>On for more than one day</h2><ul className="cg-list cg-two" style={{ gap: "0 56px" }}>{s.running.map((e) => <EventItem key={e.url} e={e} when={span(e)} />)}</ul></section>}
          <section className="cg-wrap">
            <h2>Open this weekend</h2>
            <p className="cg-lead">Prices were read on the official pages on {g.checked}.</p>
            <table className="cg-table">
              <thead><tr><th scope="col">Place</th><th scope="col">Adult</th><th scope="col">Saturday</th><th scope="col">Sunday</th></tr></thead>
              <tbody>{g.places.map((p) => <tr key={p.id}><th scope="row"><a href={p.url} target="_blank" rel="noopener">{p.name}</a></th><td>{priceOf(p)}</td><td>{closedOn(p, w[1]) ? "Closed" : "Open"}</td><td>{closedOn(p, w[2]) ? "Closed" : "Open"}</td></tr>)}</tbody>
              <caption>Based on each place&apos;s regular days. Holidays can change them, so check before you go.</caption>
            </table>
          </section>
          {!!s.next.length && <section className="cg-wrap"><h2>Coming up next</h2><ul className="cg-list cg-two" style={{ gap: "0 56px" }}>{s.next.map((e) => <EventItem key={e.url} e={e} when={dateLabel(e.start)} />)}</ul></section>}
        </>}

        {topic.slug === "free" && <>
          <section className="cg-wrap">
            <h2>Free places</h2>
            <ul className="cg-places">
              {free.map((p) => (
                <li key={p.id}><b className="cg-band">Free</b><h3><a href={p.url} target="_blank" rel="noopener">{p.name}</a></h3><p>{p.text}</p><p className="cg-small">{p.hours}. <a href={mapUrl(`${p.name} ${p.address || ""} ${g.name} ${g.abbr}`)} target="_blank" rel="noopener">Map</a></p></li>
              ))}
            </ul>
          </section>
          {ad}
          <section className="cg-wrap cg-two">
            <div><h2>Parks, water play and a market</h2><Rows rows={g.free!.more} /></div>
            <div><h2>Museums for less</h2><Rows rows={g.free!.days} /></div>
          </section>
          <section className="cg-wrap cg-two">
            {(() => { const p = g.plans.find((x) => x.ids.every((id) => free.some((f) => f.id === id))); return p ? <div><h2>{p.title}</h2><p className="cg-lead">{p.note} {p.who} only.</p><ol className="cg-steps">{p.ids.map((id) => { const x = free.find((f) => f.id === id)!; return <li key={id}><b>{x.name}</b>{x.hours}</li>; })}</ol></div> : null; })()}
            <div><h2>Not free after all</h2><ul className="cg-list">{g.free!.not.map(([a, b]) => <li key={a}><h3>{a}</h3><p>{b}</p></li>)}</ul></div>
          </section>
        </>}

        {topic.slug === "cruise-parking" && c && <>
          <section className="cg-wrap cg-two">
            <div><h2>The port&apos;s own parking</h2><Rows rows={c.garage} /></div>
            <div><h2>How the day goes</h2><ol className="cg-steps">{c.steps.map(([a, b]) => <li key={a}><b>{a}</b>{b}</li>)}</ol></div>
          </section>
          {ad}
          <section className="cg-wrap">
            <h2>What a nearby lot costs</h2>
            <p className="cg-lead"><a href={c.lot.url} target="_blank" rel="noopener"><b>{c.lot.name}</b></a>: {c.lot.note}</p>
            <table className="cg-table">
              <thead><tr><th scope="col">Cruise length</th><th scope="col">Booked online</th><th scope="col">Paid on arrival</th><th scope="col">Taxi, airport and back</th></tr></thead>
              <tbody>{c.lot.nights.map(([n, a, b]) => <tr key={n}><th scope="row">{n} nights</th><td>{usd(a)}</td><td>{usd(b)}</td><td>$80</td></tr>)}</tbody>
              <caption>Listed by {c.lot.name} on {c.checked}, before tax and fee. Taxi is the airport&apos;s flat rate of $40 each way. We have no paid tie to these lots.</caption>
            </table>
          </section>
          <section className="cg-wrap cg-two">
            <div><h2>Other ways</h2><Rows rows={c.other} /></div>
            <div><h2>Terminals</h2><Rows rows={c.terminals} /><h2 style={{ marginTop: 44 }}>Who parks free at the port</h2><ul className="cg-bul">{c.exempt.map((x) => <li key={x}>{x}</li>)}</ul><p className="cg-small" style={{ marginTop: 10 }}>Bring your driver&apos;s license and registration. Other disabled permits pay the posted rate.</p></div>
          </section>
        </>}

        {!!partners.length && <div className="cg-wrap" style={{ paddingTop: 30 }}><p className="cg-partner">{partners.map((p) => <a key={p.href} href={p.href} target="_blank" rel="sponsored noopener" data-track="guide_partner">{p.label}</a>)} <span className="cg-small">Partner link: if you book, we may earn a commission, at no extra cost to you.</span></p></div>}
        <Faq faqs={faqs} />
        <nav className="cg-wrap cg-topics" aria-label="More pages">
          {guideTopics(g).filter((t) => t.slug !== topic.slug).map((t) => <a key={t.slug} href={`${path}/${t.slug}`}><b>{t.label}</b>{t.about.replace(/^./, (x) => x.toUpperCase())}</a>)}
          <a href={path}><b>Plan the whole trip</b>Tell the guide your dates and budget and get a day by day plan</a>
        </nav>
        <p className="cg-wrap cg-small" style={{ paddingTop: 30, paddingBottom: 72 }}>{topic.slug === "cruise-parking" ? `Checked ${c!.checked} on the pages linked above.` : `Prices and hours checked ${g.checked} on the pages linked above.`} The picture at the top is a drawing made with AI, not a photo.</p>
      </main>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </div>
  );
}
