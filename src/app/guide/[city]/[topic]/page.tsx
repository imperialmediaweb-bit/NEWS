import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "../../guide.css";
import Footer from "@/components/Footer";
import GuideAdView, { OpenSpot } from "@/components/city-guide/GuideAd";
import ParkingCalc from "@/components/city-guide/ParkingCalc";
import { generateContent } from "@/data/generate-content";
import { siteFromHeaders } from "@/lib/topic-page";
import { mockupOf, shade } from "@/config/design-cfg";
import PartnerOffers from "@/components/PartnerOffers";
import { closedOn, guideFor, guideTopics, mapUrl, pageOf, partnerLinks, priceOf, usd } from "@/lib/city-guides";
import type { Block, CityGuide, Row } from "@/lib/city-guides/types";
import { cityEvents, dateLabel, rangeLabel, sortWeekend, todayIn, weekendOf, type CityEvent } from "@/lib/city-guides/weekend";
import { nearby, waterTemp } from "@/lib/city-guides/live";
import { guideBanners, guideSponsor, sponsorFor } from "@/lib/guide-ads";
import { getForecastPeriods } from "@/lib/local-data";

/** Pages of a city guide built on one search each: today, this-weekend, free, cruise-parking and the data-driven ones in g.pages. */
export const dynamic = "force-dynamic";
const load = (p: { city: string; topic: string }) => {
  const site = siteFromHeaders(), g = guideFor(site.slug, p.city), topic = g?.published ? guideTopics(g).find((t) => t.slug === p.topic) : undefined;
  return { site, g, topic };
};
const weekend = () => weekendOf(todayIn("America/New_York"));

function head(g: CityGuide, slug: string) {
  const range = rangeLabel(weekend()), pg = pageOf(g, slug);
  if (pg) return { title: pg.title, description: pg.description, h1: pg.h1, small: pg.small, intro: pg.answer, img: pg.img };
  if (slug === "today") {
    const d = dateLabel(todayIn("America/New_York"));
    return {
      title: `Things to Do in ${g.name} Today: ${d}`,
      description: `What to do in ${g.name} today and tonight, ${d}: events, the forecast, which attractions are open and what is free.`,
      h1: `Things to do in ${g.name} today`, small: d, intro: "", img: "hero",
    };
  }
  if (slug === "this-weekend") return {
    title: `Things to Do in ${g.name} This Weekend: ${range}`,
    description: `${g.name} events this weekend, ${range}: what is on Friday, Saturday and Sunday, the forecast and which attractions are open.`,
    h1: `Things to do in ${g.name} this weekend`, small: range,
    intro: `Events by day from the official ${g.calendar!.name} calendar, plus what is open and what is free. Times and tickets are on each event's page.`, img: "hero",
  };
  if (slug === "free") return {
    title: `Free Things to Do in ${g.name}, ${g.abbr}: Parks, Museums and Free Days`,
    description: `Free things to do in ${g.name}, the Riverwalk, the streetcar, a museum, splash pads, manatees in winter, and the days when paid museums cost less.`,
    h1: `Free things to do in ${g.name}`, small: "Checked on the official pages",
    intro: "Places that cost nothing, museums that are free or cheap on the right day, and the ones people call free that are not.", img: "ybor",
  };
  return {
    title: `${g.name} Cruise Port Parking: Garage, Nearby Lots and Prices`,
    description: `Where to park for a cruise from ${g.cruise!.port}: the official garage, nearby lot prices for 4, 5, 7 and 14 nights, terminals, valet and who parks free.`,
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
/** One section of a data-driven page. */
const BlockView = ({ b }: { b: Block }) => (
  <div>
    <h2>{b.h}</h2>
    {b.lead && <p className="cg-lead">{b.lead}</p>}
    {b.rows && <Rows rows={b.rows} />}
    {b.table && (
      <div className="cg-tablewrap"><table className="cg-table">
        <thead><tr>{b.table.head.map((x) => <th key={x} scope="col">{x}</th>)}</tr></thead>
        <tbody>{b.table.rows.map(([a, ...r]) => <tr key={a}><th scope="row">{a}</th>{r.map((x, i) => <td key={i} data-l={b.table!.head[i + 1]}>{x}</td>)}</tr>)}</tbody>
        <caption>{b.table.caption}</caption>
      </table></div>
    )}
    {b.steps && <ol className="cg-steps">{b.steps.map(([a, x]) => <li key={a}><b>{a}</b>{x}</li>)}</ol>}
    {b.stops && <ol className="cg-stops">{b.stops.map(([a, d, x]) => <li key={a}><b>{a}</b><span>{d}</span><p>{x}</p></li>)}</ol>}
    {b.list && <ul className="cg-list">{b.list.map(([a, x]) => <li key={a}><h3>{a}</h3><p>{x}</p></li>)}</ul>}
    {b.bullets && <ul className="cg-bul">{b.bullets.map((x) => <li key={x}>{x}</li>)}</ul>}
  </div>
);
/** Two half blocks in a row share one line. */
const pairs = (bs: Block[]) => bs.reduce<Block[][]>((o, b) => { const l = o[o.length - 1]; if (b.half && l?.length === 1 && l[0].half) l.push(b); else o.push([b]); return o; }, []);
const EventItem = ({ e, when }: { e: CityEvent; when?: string }) => (
  <li><a href={e.url} target="_blank" rel="noopener">{e.name}</a><p>{when && <><b>{when}</b><br /></>}{[e.venue, e.town].filter(Boolean).join(", ")}{e.address && <> (<a href={mapUrl(`${e.venue} ${e.address} ${e.town}`)} target="_blank" rel="noopener" style={{ font: "inherit", textDecoration: "underline" }}>map</a>)</>}</p></li>
);

export default async function GuideTopicPage({ params }: { params: { city: string; topic: string } }) {
  const { site, g, topic } = load(params);
  if (!g || !topic) notFound();
  const m = mockupOf(site.slug), ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  const base = `https://${site.domain}`, path = `/guide/${g.slug}`, h = head(g, topic.slug), w = weekend(), today = todayIn("America/New_York");
  const isWeekend = topic.slug === "this-weekend", isToday = topic.slug === "today", pg = pageOf(g, topic.slug), wg = pg?.widget;
  const [sponsor, ads, list, fc, water, near] = await Promise.all([
    guideSponsor(site.slug, g.slug).then((x) => sponsorFor(x, params.topic)).catch(() => null), guideBanners(site.slug, g.slug, 1).catch(() => []),
    isWeekend || isToday ? cityEvents(g) : Promise.resolve([]), isWeekend || isToday ? getForecastPeriods(g.name, g.lat, g.lon).catch(() => null) : Promise.resolve(null),
    wg?.kind === "water" ? Promise.all(wg.stations.map(([id, n]) => waterTemp(id, n))).then((x) => x.flatMap((y) => (y ? [y] : []))) : Promise.resolve([]),
    pg?.near ? nearby(site.slug, g.slug, pg.near).catch(() => []) : Promise.resolve([]),
  ]);
  const onToday = list.filter((e) => e.start === today && e.end === today), alsoToday = list.filter((e) => e.start !== e.end && e.start <= today && e.end >= today);
  const openToday = g.places.filter((p) => !closedOn(p, today)), wToday = new Date(`${today}T12:00:00Z`).getUTCDay(), marketToday = (g.weekly || []).filter((x) => x.day === wToday);
  // on a big holiday regular days prove little, so the page says "usually" and tells the reader to call
  const holiday = /-(12-25|01-01|07-04)$/.test(today) || /^(Thanksgiving|Christmas|New Year)/i.test(fc?.[0]?.name || "");
  const now = fc?.[0], later = fc?.[1];
  const s = sortWeekend(list.filter((e) => e.end >= today), w);
  const free = g.places.filter((p) => p.adult === 0);
  const partners = partnerLinks(g.name, g.state).filter((p) => (/^(cruise-parking|airport-parking|from-the-airport|gasparilla|beaches)$/.test(topic.slug) ? p.kind === "stay" : p.kind === "tours"));
  const range = rangeLabel(w), dayNames = w.map((d) => dateLabel(d, { weekday: "long" }));
  const named = s.byDay.flatMap((l, i) => l.slice(0, 2).map((e) => `${e.name} (${dayNames[i]}, ${e.venue})`)).slice(0, 5);
  const todayNames = [...onToday, ...alsoToday].slice(0, 4).map((e) => `${e.name}${e.venue ? ` (${e.venue})` : ""}`);
  const short = pg ? pg.answer
    : isToday ? `On ${dateLabel(today)}, ${todayNames.length ? `the ${g.calendar!.name} calendar lists ${todayNames.join(", ")}. ` : ""}${holiday ? `Today is a holiday and many attractions are closed, so call before you go. The ${free[0].name} is always open.` : `${openToday.length} of the ${g.places.length} attractions in this guide are open today by their regular days, among them ${openToday.slice(0, 3).map((p) => p.name).join(", ")}.`}${now ? ` ${now.name}: ${now.temp}°${now.unit}, ${now.short.toLowerCase()}.` : ""}`
    : isWeekend ? (named.length ? `For ${range}, the ${g.calendar!.name} calendar lists ${named.join("; ")}. Free any day: ${free.slice(0, 3).map((p) => p.name).join(", ")}.` : `For ${range}, see the events by day below. Free any day: ${free.slice(0, 3).map((p) => p.name).join(", ")}.`)
    : topic.slug === "free" ? `The best free things to do in ${g.name} are ${free.map((p) => p.name).join(", ")}. The city's splash pads and parks cost nothing either, and the Museum of Art is pay what you wish on Thursday from 4 to 8pm.`
    : g.cruise!.answer;
  const faqs: Array<[string, string]> = isWeekend ? [
    ...(named.length ? [[`What is happening in ${g.name} this weekend?`, `For ${range}, the ${g.calendar!.name} calendar lists ${named.join("; ")}${s.running.length ? `, and ${s.running.length} more that run over several days` : ""}.`] as [string, string]] : []),
    [`What is free in ${g.name} this weekend?`, `${free.filter((p) => !closedOn(p, w[1]) || !closedOn(p, w[2])).map((p) => p.name).join(", ")}${(g.weekly || []).map((x) => ` and the ${x.name}`).join("")}.`],
    [`Which ${g.name} attractions are open on Sunday?`, `On ${dateLabel(w[2])}: ${g.places.filter((p) => !closedOn(p, w[2])).map((p) => p.name).join(", ")}. Check the hours for that day before you go.`],
    [`What can you do in ${g.name} if it rains?`, `${g.places.filter((p) => p.tags.includes("rain") && !closedOn(p, w[1])).map((p) => p.name).join(", ")} are indoors or under a roof and open on Saturday.`],
  ] : pg ? pg.faqs : isToday ? [
    [`What is there to do in ${g.name} today?`, short],
    ...(openToday.length && !holiday ? [[`What is open in ${g.name} today?`, `${openToday.map((p) => `${p.name} (${priceOf(p).toLowerCase()})`).join(", ")}. Holidays can change hours, so check before you go.`] as [string, string]] : []),
    [`What is free in ${g.name} today?`, holiday ? `The ${free[0].name} is free and always open. Other free places may close for the holiday.` : `${openToday.filter((p) => p.adult === 0).map((p) => p.name).join(", ")}.`],
    [`What can you do in ${g.name} tonight?`, `Walk the Riverwalk, eat at Armature Works, or ride the free streetcar to Ybor City for its restaurants and bars. ${holiday ? "Holiday hours can differ, so check first." : wToday === 5 || wToday === 6 ? "The streetcar runs until 2am tonight." : "The streetcar runs until 11pm tonight."}`],
  ] : topic.slug === "free" ? g.free!.faqs : g.cruise!.faqs;
  const items = isToday ? [...onToday, ...alsoToday].map((e) => ({ name: e.name, url: e.url })) : isWeekend ? [...s.byDay.flat(), ...s.running].map((e) => ({ name: e.name, url: e.url }))
    : topic.slug === "free" ? [...free.map((p) => ({ name: p.name, url: p.url })), ...g.free!.more.map((r) => ({ name: r[0], url: r[3] }))] : [];
  const ld = [
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["Home", base], [`${g.name} Guide`, base + path], [topic.label, `${base}${path}/${topic.slug}`]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    { "@context": "https://schema.org", "@type": "WebPage", name: h.title, description: h.description, url: `${base}${path}/${topic.slug}`, inLanguage: "en-US", dateModified: isWeekend || isToday ? today : new Date(`${pg?.checked || g.checked} 12:00 UTC`).toISOString().slice(0, 10), publisher: { "@type": "NewsMediaOrganization", name: site.name, url: base }, speakable: { "@type": "SpeakableSpecification", cssSelector: [".cg-answer p"] }, about: pg?.about_ld || { "@type": "City", name: `${g.name}, ${g.state}` } },
    ...(pg?.events || []).filter((e) => e.end.slice(0, 10) >= today).map((e) => ({ "@context": "https://schema.org", "@type": "Event", name: e.name, startDate: e.start, endDate: e.end, eventStatus: "https://schema.org/EventScheduled", eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode", isAccessibleForFree: true, url: e.url, description: pg!.answer, organizer: { "@type": "Organization", name: e.organizer }, location: { "@type": "Place", name: e.place, address: { "@type": "PostalAddress", streetAddress: e.address, addressLocality: g.name, addressRegion: g.abbr, addressCountry: "US" } } })),
    ...(items.length ? [{ "@context": "https://schema.org", "@type": "ItemList", name: h.h1, itemListElement: items.map((x, i) => ({ "@type": "ListItem", position: i + 1, ...x })) }] : []),
  ];
  const ad = <div className="cg-wrap" style={{ paddingTop: 20 }}>{sponsor ? <GuideAdView ad={sponsor} sponsor guide={g.name} /> : ads[0] ? <GuideAdView ad={ads[0]} guide={g.name} /> : <OpenSpot guide={g.name} slug={g.slug} />}</div>;
  const span = (e: CityEvent) => (s.series(e) ? `Some dates until ${dateLabel(e.end, { month: "long", day: "numeric" })}. Check the day` : `${dateLabel(e.start, { weekday: "short", month: "short", day: "numeric" })} to ${dateLabel(e.end, { weekday: "short", month: "short", day: "numeric" })}`);
  const c = g.cruise;
  const left = wg?.kind === "countdown" ? Math.round((Date.parse(`${wg.date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86400000) : 0;
  const menu = guideTopics(g).filter((t) => ["today", "this-weekend", "gasparilla", "ybor-city", "airport-parking", topic.slug].includes(t.slug));

  return (
    <div className="cg" style={{ "--ink": ink, "--acc": acc, "--acc-dark": shade(acc, 0.24) } as React.CSSProperties}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <header className="cg-top"><div>
        <div className="cg-brand"><a href={path} style={{ textDecoration: "none" }}><b>{g.name} Express Guide</b></a><span className="cg-by">by <a href="/">{site.name}</a></span></div>
        <nav className="cg-menu" aria-label={`${g.name} guide`}>
          {menu.map((t) => <a key={t.slug} href={`${path}/${t.slug}`} aria-current={t.slug === topic.slug ? "page" : undefined}>{t.menu}</a>)}
          <a href="#pages">All pages</a>
          <a href={`${path}#plan`}>Plan my trip</a>
        </nav>
      </div></header>
      {site.slug === "florida-express" && <p className="cg-aff">Some links in this guide are affiliate links. We may earn a commission if you buy or book.</p>}
      <main>
        <div className="cg-sub">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/guide/${g.slug}/${h.img}.webp`} alt="" width={1536} height={1024} fetchPriority="high" />
          <div><h1>{h.h1}<small>{h.small}</small></h1>{!pg && h.intro && <p>{h.intro}</p>}</div>
        </div>
        <section className="cg-wrap cg-answer">
          <p>{short}</p>
          <p className="cg-small">{isWeekend || isToday ? `Updated ${dateLabel(today)}` : `Checked ${pg?.checked || c?.checked || g.checked}`} on official pages, by {site.name}.</p>
        </section>

        {pg && <>
          {wg?.kind === "countdown" && left >= 0 && <section className="cg-wrap cg-live"><p><strong>{left === 0 ? "Today" : left}</strong>{left === 0 ? `${wg.name} is today` : `${left === 1 ? "day" : "days"} until ${wg.name}`}</p></section>}
          {wg?.kind === "water" && !!water.length && (
            <section className="cg-wrap cg-live">
              {water.map((x) => <p key={x.id}><strong>{x.f.toFixed(1)}°F</strong>{x.name}<br /><a className="cg-small" href={`https://tidesandcurrents.noaa.gov/stationhome.html?id=${x.id}`} target="_blank" rel="noopener">NOAA reading, {x.at}</a></p>)}
              {wg.warmAt && <p className="cg-verdict">{water[0].f < wg.warmAt ? `The bay is below ${wg.warmAt}°F, so you are likely to see many manatees.` : `The bay is ${wg.warmAt}°F or warmer, so expect fewer manatees. A colder day is better.`}</p>}
            </section>
          )}
          {wg?.kind === "parking" && g.parking && <section className="cg-wrap"><ParkingCalc {...g.parking} /></section>}
          <section className="cg-wrap" style={{ paddingTop: 34 }}><dl className="cg-stats">{pg.facts.map(([a, b]) => <div key={b}><dt><b>{a}</b></dt><dd>{b}</dd></div>)}</dl></section>
          {pairs(pg.blocks).map((row, i) => (
            <div key={row[0].h}>
              <section className={`cg-wrap${row.length > 1 ? " cg-two" : ""}`}>{row.map((b) => <BlockView key={b.h} b={b} />)}</section>
              {i === 0 && ad}
            </div>
          ))}
          {pg.near && !!near.length && (
            <section className="cg-wrap">
              <h2>{pg.near.title}</h2>
              <p className="cg-lead">{pg.near.lead}</p>
              <ul className="cg-list cg-two" style={{ gap: "0 56px" }}>{near.map((x) => <li key={x.slug}><a href={`/directory/listing/${x.slug}`}>{x.name}</a><p>{x.address}. {x.miles < 0.1 ? "Around the corner" : `${x.miles.toFixed(1)} mile`}{x.phone ? `. ${x.phone}` : ""}</p></li>)}</ul>
              <p style={{ marginTop: 16 }}><a href={`/directory/${g.slug}`}>All {g.name} businesses</a></p>
            </section>
          )}
        </>}

        {isToday && <>
          <section className="cg-wrap cg-two">
            <div>
              <h2>On today</h2>
              <ul className="cg-list">
                {onToday.map((e) => <EventItem key={e.url} e={e} />)}
                {marketToday.map((x) => <li key={x.name}><a href={x.url} target="_blank" rel="noopener">{x.name}</a><p><b>{x.when}</b><br />{x.text}</p></li>)}
                {alsoToday.slice(0, onToday.length ? 2 : 4).map((e) => <EventItem key={e.url} e={e} when={span(e)} />)}
                {alsoToday.length > (onToday.length ? 2 : 4) && <li><p><a href={`${path}/this-weekend`}>{alsoToday.length - (onToday.length ? 2 : 4)} more that run for several days</a></p></li>}
                {!onToday.length && !alsoToday.length && !marketToday.length && <li><p>The calendar lists no event for today. See what is open below, or <a href={`${path}/this-weekend`}>this weekend</a>.</p></li>}
              </ul>
              <p className="cg-small" style={{ marginTop: 14 }}>Events: <a href={g.calendar!.url} target="_blank" rel="noopener">{g.calendar!.name}</a>. Confirm with the organizer before you go.</p>
            </div>
            <div>
              {now && <><h2>Weather</h2><p className="cg-lead">{now.name}: {now.temp}°{now.unit}, {now.short.toLowerCase()}{now.rain ? `, ${now.rain}% chance of rain` : ""}.{later && ` ${later.name}: ${later.temp}°, ${later.short.toLowerCase()}.`}</p>
                <p style={{ marginTop: 10 }}><a href={`${path}/${(now.rain || 0) >= 50 || (now.isDay && now.temp >= 92) ? "indoor" : "riverwalk"}`}>{(now.rain || 0) >= 50 || (now.isDay && now.temp >= 92) ? "Go for the indoor places" : "A good day for the Riverwalk"}</a></p></>}
              <h2 style={{ marginTop: now ? 44 : 0 }}>Tonight</h2>
              <ul className="cg-list">
                <li><h3>Ybor City</h3><p>Restaurants and bars on 7th Avenue. The free streetcar {holiday ? "may keep holiday hours; it normally runs" : "runs"} until {wToday === 5 || wToday === 6 ? "2am" : "11pm"}. <a href={`${path}/ybor-city`} style={{ font: "inherit", textDecoration: "underline" }}>Ybor City page</a></p></li>
                <li><h3>Riverwalk</h3><p>Open all night, from Sparkman Wharf to Armature Works. <a href={`${path}/riverwalk`} style={{ font: "inherit", textDecoration: "underline" }}>Stops and parking</a></p></li>
              </ul>
            </div>
          </section>
          {ad}
          <section className="cg-wrap">
            <h2>{holiday ? `Usually open on ${dateLabel(today, { weekday: "long" })}s` : "Open today"}</h2>
            <p className="cg-lead">{holiday && <b>Today is a holiday: call first, many of these close. </b>}By each place&apos;s regular days and the holidays it lists. Prices read on the official pages on {g.checked}.</p>
            <div className="cg-tablewrap"><table className="cg-table">
              <thead><tr><th scope="col">Place</th><th scope="col">Adult</th><th scope="col">Hours</th></tr></thead>
              <tbody>{openToday.map((p) => <tr key={p.id}><th scope="row"><a href={p.url} target="_blank" rel="noopener">{p.name}</a></th><td data-l="Adult">{priceOf(p)}</td><td data-l="Hours">{p.hours}</td></tr>)}</tbody>
              <caption>Closed today: {g.places.filter((p) => closedOn(p, today)).map((p) => p.name).join(", ") || "none on this list"}. Holidays can change hours, so check before you go.</caption>
            </table></div>
          </section>
        </>}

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
                <li key={p.id}><b className="cg-band">Free</b><h3><a href={p.url} target="_blank" rel="noopener">{p.name}</a></h3><p>{g.free?.tips?.[p.id] || p.text}</p><p className="cg-small">{p.hours}. <a href={mapUrl(`${p.name} ${p.address || ""} ${g.name} ${g.abbr}`)} target="_blank" rel="noopener">Map</a></p></li>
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

        <PartnerOffers site={site.slug} state={g.state} city={g.name} citySlug={g.slug} page={topic.slug} max={2} wrap="cg-wrap" />
        {!!partners.length && <div className="cg-wrap" style={{ paddingTop: 30 }}><p className="cg-partner">{partners.map((p) => <a key={p.href} href={p.href} target="_blank" rel="sponsored nofollow noopener" data-track="guide_partner">{p.label}</a>)} <span className="cg-small">Partner link: if you book, we may earn a commission, at no extra cost to you.</span></p></div>}
        <Faq faqs={faqs} />
        {pg && <p className="cg-wrap cg-small" style={{ paddingTop: 30 }}>Sources: {pg.sources.map(([a, u], i) => <span key={u + a}>{i ? ", " : ""}<a href={u} target="_blank" rel="noopener">{a}</a></span>)}.</p>}
        <nav id="pages" className="cg-wrap cg-topics" aria-label="More pages">
          {guideTopics(g).filter((t) => t.slug !== topic.slug).map((t) => <a key={t.slug} href={`${path}/${t.slug}`}><b>{t.label}</b>{t.about.replace(/^./, (x) => x.toUpperCase())}</a>)}
          <a href={path}><b>Plan the whole trip</b>Tell the guide your dates and budget and get a day by day plan</a>
        </nav>
        <p className="cg-wrap cg-small" style={{ paddingTop: 30, paddingBottom: 72 }}>{pg ? `Facts checked ${pg.checked}. Prices and hours change, so confirm on the linked page before you go.` : topic.slug === "cruise-parking" ? `Checked ${c!.checked} on the pages linked above.` : `Prices and hours checked ${g.checked} on the pages linked above.`} The picture at the top is a drawing made with AI, not a photo.</p>
      </main>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </div>
  );
}
