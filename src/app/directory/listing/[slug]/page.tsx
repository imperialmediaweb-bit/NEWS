import { mdStrip } from "@/lib/markdown-lite";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { rcPhase, voteLink, rcDate, RC_YEAR, RC_CLOSES } from "@/lib/readers-choice";
import { proActive, OWNED_LABEL, type Profile } from "@/lib/verified-pro";
import { expressScore } from "@/lib/express-score";
import pool from "@/lib/db";
import { siteFromHeaders } from "@/lib/topic-page";
import { slugMovedTo, getBusiness, reviewsOf, listBusinesses, isSpotlight, ratingOf, bizHref, collapseChains, categoryPhoto, nearby, storiesAbout, liveDeals } from "@/lib/directory";
import { catBySlug } from "@/lib/directory-categories";
import { ownerStats } from "@/lib/directory-owner";
import { parseHours, openNow, rangeText, DAY_NAMES } from "@/lib/opening-hours";
import { TZ } from "@/config/timezones";
import { mockupOf } from "@/config/design-cfg";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";
import { BizCard, Crumbs, OsmCredit, Stars } from "@/components/directory/parts";
import ReviewForm from "@/components/directory/ReviewForm";
import WriteReview from "@/components/directory/WriteReview";
import RemoveRequest from "@/components/directory/RemoveRequest";
import AskBiz from "@/components/directory/AskBiz";
import SiteContact from "@/components/directory/SiteContact";
import ProfileFx from "@/components/directory/ProfileFx";
import StorefrontArt from "@/components/directory/StorefrontArt";
import AiFoundBanner from "@/components/AiFoundBanner";
import FollowBox from "@/components/directory/FollowBox";
import Ic from "@/components/directory/Ic";
import { bizSiteFor, isLive } from "@/lib/business-site";
import BizTracker from "@/components/directory/BizTracker";
import { esOn } from "@/lib/spanish";

/**
 * One business. LocalBusiness markup with the specific schema.org type; stars
 * only from verified reader reviews; opening hours parsed into a week table
 * with a live "Open now" badge in the state's time zone; an OpenStreetMap map;
 * nearby businesses by real distance; the paper's own stories that name the
 * business; questions answered from the listing's data (FAQPage). The hero
 * uses a free category photo and the business's own site icon.
 * Pages with nothing beyond the imported basics stay noindex, follow until
 * the owner claims the listing, adds a description or a reader reviews it.
 */
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const site = siteFromHeaders();
  const b = await getBusiness(site.slug, params.slug);
  if (!b) return { robots: { index: false } };
  const cat = catBySlug(b.category);
  const rich = b.claimed || b.rating_count > 0 || !!b.description || !!(b as { index_ok?: boolean }).index_ok;
  return {
    title: `${b.name} · ${cat?.one ? cat.one[0].toUpperCase() + cat.one.slice(1) : "Business"} in ${b.city}, ${site.stateAbbr}: Hours, Phone, Reviews`,
    description: `${b.name} in ${b.city}, ${site.state}${b.address ? ` at ${b.address}` : ""}: ${b.phone ? `phone ${b.phone}, ` : ""}opening hours, map, directions${b.rating_count ? ` and ${b.rating_count} reader review${b.rating_count === 1 ? "" : "s"}` : " and reader reviews"}.`,
    alternates: { canonical: `https://${site.domain}${bizHref(b)}`, languages: esOn(site.stateAbbr) && (b.description || (b as { auto_summary?: string | null }).auto_summary) ? { en: `https://${site.domain}${bizHref(b)}`, es: `https://${site.domain}${bizHref(b)}/es` } : undefined },
    robots: rich && b.status === "active" ? undefined : { index: false, follow: true },
    openGraph: b.photo_url ? { images: [b.photo_url] } : undefined,
  };
}

export default async function BusinessPage({ params, searchParams }: { params: { slug: string }; searchParams: { reviewed?: string; confirmed?: string; utm_source?: string; alerts?: string } }) {
  const site = siteFromHeaders();
  const b = await getBusiness(site.slug, params.slug);
  if (!b) {
    // a renamed listing: its old address goes to the new one
    const moved = await slugMovedTo(site.slug, params.slug);
    if (moved) permanentRedirect(`/directory/listing/${moved}`);
    notFound();
  }
  const cat = catBySlug(b.category);
  const [reviews, related, photo, near, news] = await Promise.all([
    reviewsOf(b.id),
    listBusinesses(site.slug, { city: b.city_slug, category: b.category, limit: 12 }),
    categoryPhoto(b.category).catch(() => null),
    b.lat != null && b.lon != null ? nearby(site.slug, b.lat, b.lon, b.id, 6).catch(() => []) : Promise.resolve([]),
    storiesAbout(site.slug, b.name).catch(() => []),
  ]);
  const deals = await liveDeals(site.slug, { businessId: b.id }).catch(() => []);
  // unclaimed listings show the owner how many people looked at them (a reason to claim)
  const views30 = b.claimed ? 0 : ((await ownerStats(b.id, 30).catch(() => ({} as Record<string, number>))).view || 0);
  const bsite = await bizSiteFor(b.id).catch(() => null);
  const siteLive = !!bsite && isLive(bsite);
  const m = mockupOf(site.slug);
  const ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  const spot = isSpotlight(b);
  const rating = ratingOf(b);
  const url = `https://${site.domain}${bizHref(b)}`;
  const tz = TZ[site.state] || "America/New_York";
  const week = parseHours(b.hours);
  const status = week ? openNow(week, tz) : null;
  const host = b.website ? (() => { try { return new URL(b.website).hostname; } catch { return null; } })() : null;
  const hero = b.photo_url || photo?.url || null;
  const fullAddress = [b.address, b.city, `${site.stateAbbr}${b.zip ? ` ${b.zip}` : ""}`].filter(Boolean).join(", ");
  const mapUrl = b.lat != null && b.lon != null ? `https://www.openstreetmap.org/?mlat=${b.lat}&mlon=${b.lon}#map=17/${b.lat}/${b.lon}` : `https://www.openstreetmap.org/search?query=${encodeURIComponent(`${b.name} ${fullAddress}`)}`;
  const embed = b.lat != null && b.lon != null ? `https://www.openstreetmap.org/export/embed.html?bbox=${b.lon - 0.006}%2C${b.lat - 0.004}%2C${b.lon + 0.006}%2C${b.lat + 0.004}&layer=mapnik&marker=${b.lat}%2C${b.lon}` : null;
  const one = cat?.one || "business";

  // questions answered from the listing itself (nothing invented)
  const faqs: Array<[string, string]> = [];
  if (b.hours) faqs.push([`What are ${b.name}'s hours?`, week ? DAY_NAMES.map((d, i) => `${d}: ${rangeText(week[i])}`).join("; ") + "." : `${b.name} lists its hours as: ${b.hours}.`]);
  if (b.phone) faqs.push([`What is ${b.name}'s phone number?`, `You can call ${b.name} in ${b.city} at ${b.phone}.`]);
  if (b.address) faqs.push([`Where is ${b.name} located?`, `${b.name} is at ${fullAddress}.`]);
  if (b.website) faqs.push([`Does ${b.name} have a website?`, `Yes: ${host || b.website}.`]);
  faqs.push([`Is ${b.name} a good ${one}?`, b.rating_count ? `${b.name} has ${rating} out of 5 stars from ${b.rating_count} verified reader review${b.rating_count === 1 ? "" : "s"} on ${site.name}.` : `${b.name} has no reviews on ${site.name} yet. If you've been a customer, you can write the first review.`]);

  // Express Score, shown with its parts: the same number that orders the town's lists
  const score = expressScore(b);
  // the owner's story: their "Meet the owner" interview, shown on the profile with the photo
  const { rows: storyRows } = await pool.query<{ title: string; slug: string; category: string; summary: string | null; featured_image: string | null }>(
    `SELECT a.title, a.slug, a.category, a.summary, a.featured_image FROM paid_orders o JOIN sites s ON s.slug = o.site_slug
       JOIN articles a ON a.site_id = s.id AND (a.category || '/' || a.slug) = o.article_slug
      WHERE o.product = 'owner_interview' AND o.status = 'published' AND o.site_slug = $1 AND lower(o.business) = lower($2) ORDER BY o.id DESC LIMIT 1`,
    [site.slug, b.name]).catch(() => ({ rows: [] }));
  const story = storyRows[0];
  // Verified Pro: the owner's profile (founded, team, services, rates), shown only while it is on
  const pro = await proActive(b.id).catch(() => false);
  // the owner's interview, if it was published (a paid "Meet the Owner" story)
  const interview = pro ? ((await pool.query(`SELECT a.slug FROM articles a JOIN sites s ON s.id = a.site_id WHERE s.slug = $1 AND a.title ILIKE $2 AND (a.title ILIKE '%owner%' OR a.title ILIKE '%interview%' OR a.title ILIKE '%meet %') ORDER BY a.published_at DESC LIMIT 1`, [site.slug, `%${b.name.replace(/[%_]/g, "")}%`]).catch(() => ({ rows: [] }))).rows[0] as { slug: string } | undefined) : undefined;
  const prof: Profile = pro ? (((b as { profile?: Profile | null }).profile) || {}) : {};
  // the business's story on a line, only from what we know: founding, joining the guide, articles, Readers' Choice
  const { rows: joinedRow } = await pool.query<{ created_at: string }>(`SELECT created_at FROM businesses WHERE id = $1`, [b.id]).catch(() => ({ rows: [] }));
  const { rows: paidStories } = await pool.query<{ title: string; article_slug: string; published_at: string }>(`SELECT title, article_slug, published_at FROM paid_orders WHERE business_id = $1 AND status = 'published' AND article_slug IS NOT NULL ORDER BY published_at`, [b.id]).catch(() => ({ rows: [] }));
  const timeline: Array<{ when: Date; text: string; href?: string }> = [
    ...(prof.founded ? [{ when: new Date(Date.UTC(prof.founded, 0, 1)), text: `Founded in ${b.city}` }] : []),
    ...(joinedRow[0] && (b.claimed || b.source === "owner") ? [{ when: new Date(joinedRow[0].created_at), text: `Joined the ${site.name} Business Guide` }] : []),
    ...paidStories.map((x) => ({ when: new Date(x.published_at), text: `Featured in ${site.name}: ${x.title}`, href: `/${x.article_slug}` })),
    ...news.map((n) => ({ when: new Date(n.published_at), text: `In the news: ${n.title}`, href: `/${n.category}/${n.slug}` })),
    ...(rcPhase() === "open" ? [{ when: new Date(), text: `Nominated for Readers' Choice ${RC_YEAR}` }] : []),
  ].sort((a, z) => a.when.getTime() - z.when.getTime());
  const canMessage = !!(b.claimed && (b as { owner_email?: string | null }).owner_email);
  // only what is true of this listing
  const badges: Array<[string, string]> = [
    ...(b.claimed ? [["shield", "Owner confirmed"] as [string, string]] : []),
    ...(b.rating_count > 0 ? [["star", `${b.rating_count} reader review${b.rating_count === 1 ? "" : "s"}`] as [string, string]] : []),
    ...(rcPhase() === "open" ? [["trophy", `Readers' Choice ${RC_YEAR} nominee`] as [string, string]] : []),
    ...(prof.founded ? [["calendar", `In business since ${prof.founded}`] as [string, string]] : []),
    ...((prof.owned || []).map((o) => ["users", OWNED_LABEL[o] || o] as [string, string])),
  ];
  const ld: Record<string, unknown>[] = [{
    "@context": "https://schema.org", "@type": cat?.schema || "LocalBusiness", name: b.name, url,
    ...(prof.founded ? { foundingDate: String(prof.founded) } : {}),
    ...(prof.price_range ? { priceRange: prof.price_range } : {}),
    ...(prof.areas ? { areaServed: prof.areas.split(/,\s*/).filter(Boolean).map((a) => ({ "@type": "Place", name: a })) } : {}),
    ...(prof.payment ? { paymentAccepted: prof.payment } : {}),
    ...(prof.team?.length ? { employee: prof.team.map((t) => ({ "@type": "Person", name: t.name, jobTitle: t.role })) } : {}),
    ...(b.phone ? { telephone: b.phone } : {}),
    address: { "@type": "PostalAddress", ...(b.address ? { streetAddress: b.address } : {}), addressLocality: b.city, addressRegion: site.stateAbbr, ...(b.zip ? { postalCode: b.zip } : {}), addressCountry: "US" },
    ...(b.lat != null && b.lon != null ? { geo: { "@type": "GeoCoordinates", latitude: b.lat, longitude: b.lon } } : {}),
    ...(hero ? { image: hero } : {}),
    ...(b.description ? { description: b.description } : {}),
    ...(b.hours ? { openingHours: b.hours } : {}),
    sameAs: [b.website, b.facebook, b.instagram].filter(Boolean),
    ...(b.rating_count > 0 && rating ? {
      aggregateRating: { "@type": "AggregateRating", ratingValue: rating, reviewCount: b.rating_count, bestRating: 5, worstRating: 1 },
      review: reviews.slice(0, 10).map((r) => ({ "@type": "Review", reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5 }, author: { "@type": "Person", name: r.name }, datePublished: String(r.created_at).slice(0, 10), reviewBody: r.body })),
    } : {}),
  }, { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }];
  const badge = `<a href="${url}" target="_blank" rel="noopener"><img src="https://${site.domain}/api/directory/badge?b=${b.slug}" alt="${site.name}: ${b.name.replace(/"/g, "")}" width="440" height="150"></a>`;
  const others = collapseChains(related.filter((x) => x.id !== b.id && x.name !== b.name)).slice(0, 6);

  // the three secondary actions under Call: the first three that apply
  const secondary = ([
    b.address ? { k: "dir", href: mapUrl, label: "Directions", icon: "pin", ext: true, track: "directions" } : null,
    canMessage ? { k: "msg", href: "#message", label: "Message", icon: "message" } : null,
    { k: "rev", href: "#review", label: "Review", icon: "star" },
    b.website ? { k: "web", href: b.website, label: "Website", icon: "globe", ext: true, track: "website" } : null,
  ].filter(Boolean) as Array<{ k: string; href: string; label: string; icon: string; ext?: boolean; track?: string }>).slice(0, 3);
  const card = "rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5 md:p-6";
  const h2 = "pf-display text-[24px] font-black leading-tight md:text-[26px]";
  const glance = ([["📅", "Founded", prof.founded ? `${prof.founded} · ${new Date().getFullYear() - prof.founded} yrs` : ""], ["👥", "Team size", prof.employees], ["🏷️", "Price range", prof.price_range], ["💲", "Hourly rate", prof.hourly], ["🧰", "Minimum job", prof.min_project], ["💳", "Payment", prof.payment], ["🛡️", "Licences & insurance", prof.licenses]] as Array<[string, string, string | undefined]>).filter(([, , v]) => v);
  const areas = (prof.areas || "").split(/,\s*/).filter(Boolean);
  const langs = (prof.languages || "").split(/,\s*/).filter(Boolean);
  const proRow = pro && (glance.length || prof.services?.length || areas.length || langs.length);
  const about = b.description ? mdStrip(b.description) : (b as { auto_summary?: string | null }).auto_summary || null;
  const ownerOrTeam = pro && (prof.owner || prof.team?.length);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <BizTracker slug={b.slug} />
      <ProfileFx />
      <Header site={site} />
      <div style={{ background: ink }} className="text-white">
        <div className="mx-auto max-w-[1200px] px-4 py-3"><Crumbs domain={site.domain} items={[["Directory", "/directory"], [b.city, `/directory/${b.city_slug}`], [cat?.name || "Businesses", `/directory/${b.city_slug}/${b.category}`], [b.name, bizHref(b)]]} /></div>
      </div>
      <div className="bg-[#f6f5f1] pb-24 lg:pb-12">
      <main className="mx-auto max-w-[1200px] space-y-8 px-4 pt-6 md:space-y-10 md:pt-8">
        {/* notices: where the reader came from, what they just did */}
        <AiFoundBanner kind="listing" acc={acc} ink={ink} claimHref={b.claimed ? undefined : `/directory/join?b=${b.slug}`} />
        {/^(qr|sticker_)/.test(searchParams.utm_source || "") && (
          <section className="rounded-2xl p-5 text-white shadow-sm md:p-6" style={{ background: ink }}>
            <p className="pf-display text-[24px] font-black leading-tight">Thanks for scanning! 👋</p>
            <p className="mt-1 text-[15px] opacity-90">Been to {b.name}? A short review helps your neighbours, and the owner reads every one.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a href="#review" className="rounded-full px-5 py-2.5 text-[15px] font-black" style={{ background: acc }}><Ic n="star" size={16} className="mr-1.5 -translate-y-px" />Leave a review</a>
              {canMessage && <a href="#message" className="rounded-full bg-white px-5 py-2.5 text-[15px] font-black" style={{ color: ink }}><Ic n="message" size={16} className="mr-1.5 -translate-y-px" />Ask for a quote</a>}
              {b.phone && <a data-track="call" href={`tel:${b.phone.replace(/[^\d+]/g, "")}`} className="rounded-full border border-white/50 px-5 py-2.5 text-[15px] font-bold"><Ic n="phone" size={16} className="mr-1.5 -translate-y-px" />Call</a>}
            </div>
          </section>
        )}
        {searchParams.alerts && <p className="rounded-xl bg-green-50 p-4 font-semibold text-green-800">{searchParams.alerts === "on" ? `Alerts are on: you'll hear about new deals and news from ${b.name}.` : "Alerts are off. You won't get more emails about this business."}</p>}
        {searchParams.reviewed && <p className="rounded-xl bg-green-50 p-4 font-semibold text-green-800">Thanks! Check your email and click the link to publish your review.</p>}
        {searchParams.confirmed && <p className="rounded-xl bg-green-50 p-4 font-semibold text-green-800">Your review is published. Thank you!</p>}

        {/* 1. hero */}
        <section data-fx="reveal" className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5 md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="pf-photo relative grid min-h-[240px] place-items-center overflow-hidden md:min-h-[420px]" style={{ background: ink }}>
            {b.photo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={b.photo_url} alt={b.name} className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              // no photo of their own: a drawn storefront with their name, never a random stock photo
              <StorefrontArt name={b.name} icon={cat?.icon || "🏪"} ink={ink} acc={acc} />
            )}
            {spot && <span className="absolute left-0 top-4 px-4 py-1.5 text-[13px] font-black uppercase tracking-wider text-white shadow" style={{ background: acc }}>★ Featured</span>}
            {!b.photo_url && b.claimed && <a href="/directory/owner" className="absolute bottom-3 right-3 rounded-full bg-white/90 px-3 py-1 text-[11.5px] font-bold" style={{ color: ink }}>Owner? Add your photos ›</a>}
          </div>
          <div className="flex flex-col p-5 md:p-8">
            <div className="flex items-start gap-4">
              {(b as { logo_url?: string | null }).logo_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={(b as { logo_url?: string | null }).logo_url!} alt={`${b.name} logo`} className="h-14 w-14 shrink-0 rounded-full bg-white object-contain p-1 shadow-sm ring-1 ring-black/10 md:h-16 md:w-16" />
              )}
              <div className="min-w-0">
                <h1 className="pf-display text-[32px] font-black leading-[1.05] tracking-tight md:text-[44px]" style={{ color: ink }}>{b.name}</h1>
                <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15.5px] text-gray-700">
                  {pro ? <span title="Verified Pro: owner-verified profile" className="rounded-full bg-green-700 px-2.5 py-0.5 text-[12.5px] font-black text-white">✓ Verified</span> : b.claimed ? <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-[12.5px] font-bold text-gray-700">✓ Claimed by owner</span> : null}
                  <span>{cat?.name}</span><span className="text-gray-300" aria-hidden>·</span>
                  <span><Ic n="pin" size={15} className="-translate-y-px" /> {b.address ? "" : "Serves "}{b.city}, {site.stateAbbr}{b.address ? "" : " area"}</span>
                </p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
              <Stars value={rating} count={b.rating_count} size={19} />
              {status && <p className={`text-[15px] font-bold ${status.open ? "text-emerald-700" : "text-gray-600"}`}><span className={`mr-2 inline-block h-2.5 w-2.5 rounded-full ${status.open ? "bg-emerald-500" : "bg-gray-400"}`} />{status.label}</p>}
            </div>
            {about && <p className="mt-3 line-clamp-3 text-[15.5px] leading-relaxed text-gray-700">{about}</p>}
            {badges.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2">
                {badges.map(([ic, label]) => <li key={label} className="inline-flex items-center gap-1.5 rounded-full bg-[#f6f5f1] px-3 py-1 text-[12.5px] font-bold text-gray-800"><span style={{ color: acc }}><Ic n={ic} size={14} /></span>{label}</li>)}
              </ul>
            )}
            <div className="mt-auto pt-5">
              {b.phone ? (
                <a data-track="call" href={`tel:${b.phone.replace(/[^\d+]/g, "")}`} className="pf-btn pf-call flex items-center justify-center gap-2 rounded-xl py-3.5 text-[17px] font-black text-white shadow-sm" style={{ background: acc }}><Ic n="phone" />Call {b.phone}</a>
              ) : b.website ? (
                <a data-track="website" href={b.website} target="_blank" rel={spot ? "sponsored noopener" : "nofollow noopener"} className="pf-btn flex items-center justify-center gap-2 rounded-xl py-3.5 text-[17px] font-black text-white shadow-sm" style={{ background: acc }}><Ic n="globe" />Visit website</a>
              ) : null}
              <div className={`mt-2.5 grid gap-2.5 ${secondary.length === 3 ? "grid-cols-3" : secondary.length === 2 ? "grid-cols-2" : "grid-cols-1"}`}>
                {secondary.map((x) => (
                  <a key={x.k} href={x.href} {...(x.track ? { "data-track": x.track } : {})} {...(x.ext ? { target: "_blank", rel: x.k === "web" && spot ? "sponsored noopener" : "nofollow noopener" } : {})}
                    className="pf-btn flex items-center justify-center gap-1.5 rounded-xl border border-gray-300 py-2.5 text-[14.5px] font-bold text-gray-900 hover:border-gray-900"><Ic n={x.icon} size={16} />{x.label}</a>
                ))}
              </div>
              <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[14px] font-bold">
                {pro && (b as { booking_url?: string | null }).booking_url && <a data-track="booking" href={(b as { booking_url?: string | null }).booking_url!} target="_blank" rel="nofollow noopener" className="hover:underline" style={{ color: acc }}>📅 Book online</a>}
                {(b as { ai_status?: string | null }).ai_status === "active" && b.hours && <a href={`/embed/assistant/${b.slug}?book=1`} className="hover:underline" style={{ color: acc }}>📅 Book an appointment</a>}
                <a href="#ask" className="hover:underline" style={{ color: "#6d28d9" }}>✨ Ask AI about this business</a>
                {esOn(site.stateAbbr) && <a href={`${bizHref(b)}/es`} hrefLang="es" className="text-gray-700 hover:underline">🇪🇸 Ver en español</a>}
                {siteLive && <a href={`/b/${bsite!.slug}`} className="hover:underline" style={{ color: acc }}>Visit {b.name}&apos;s own page ›</a>}
              </p>
            </div>
          </div>
        </section>

        {/* 2. contact · hours · Express Score */}
        <div className="grid items-stretch gap-5 md:grid-cols-3">
          <section data-spot className={`${card} flex flex-col`} aria-labelledby="h-contact">
            <h2 id="h-contact" className={h2} style={{ color: ink }}>Contact</h2>
            <dl className="mt-4 space-y-3 text-[15px]">
              {b.phone && <div className="flex items-start gap-3"><dt aria-hidden style={{ color: acc }}><Ic n="phone" /></dt><dd><a data-track="call" href={`tel:${b.phone.replace(/[^\d+]/g, "")}`} className="font-bold" style={{ color: acc }}>{b.phone}</a></dd></div>}
              {host && <div className="flex items-start gap-3"><dt aria-hidden style={{ color: acc }}><Ic n="globe" /></dt><dd className="min-w-0"><a data-track="website" href={b.website!} target="_blank" rel={spot ? "sponsored noopener" : "nofollow noopener"} className="break-all underline">{host}</a></dd></div>}
              <div className="flex items-start gap-3"><dt aria-hidden style={{ color: acc }}><Ic n="pin" /></dt><dd>{b.address ? fullAddress : `Serves ${b.city}, ${site.stateAbbr} area`}</dd></div>
              {(b.facebook || b.instagram) && <div className="flex items-start gap-3"><dt aria-hidden style={{ color: acc }}><Ic n="share" /></dt><dd className="flex gap-3">{b.facebook && <a href={b.facebook} target="_blank" rel="nofollow noopener" className="underline">Facebook</a>}{b.instagram && <a href={b.instagram} target="_blank" rel="nofollow noopener" className="underline">Instagram</a>}</dd></div>}
            </dl>
            <div className="mt-auto flex items-center gap-3 pt-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/directory/qr?b=${b.slug}`} alt={`QR code for ${b.name}`} className="h-16 w-16 rounded-lg ring-1 ring-black/10" loading="lazy" />
              <p className="text-[13.5px] leading-snug text-gray-600">Scan to open this page on your phone</p>
            </div>
          </section>
          <section className={`${card} flex flex-col`} aria-labelledby="h-hours">
            <h2 id="h-hours" className={h2} style={{ color: ink }}>Hours</h2>
            {status && <p className={`mt-1 text-[14px] font-bold ${status.open ? "text-emerald-700" : "text-gray-600"}`}>{status.label}</p>}
            {week ? (
              <table className="mt-3 w-full text-[14.5px]">
                <tbody>
                  {DAY_NAMES.map((d, i) => (
                    <tr key={d} className={i === status?.today ? "font-bold" : ""} style={i === status?.today ? { background: "#fdf3d7" } : undefined}>
                      <td className="whitespace-nowrap border-b border-gray-100 px-2 py-1.5">{d}</td>
                      <td className="whitespace-nowrap border-b border-gray-100 px-2 py-1.5 text-right">{rangeText(week[i])}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <p className="mt-3 whitespace-pre-line text-[15px] text-gray-700">{b.hours ? b.hours.replace(/;\s*/g, "\n") : "Hours not listed. Please call ahead."}</p>}
            <p className="mt-auto pt-3 text-[12px] text-gray-500">{b.city} local time. Holiday hours may differ; call ahead.</p>
          </section>
          <section className={`${card} flex flex-col`} aria-labelledby="h-score">
            <div className="flex items-center justify-between gap-4">
              <div><h2 id="h-score" className={h2} style={{ color: ink }}>Express Score</h2><p className="mt-1 text-[13px] italic text-gray-500">Nobody can pay for this score.</p></div>
              <div className="grid h-[88px] w-[88px] shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(${acc} ${score.total * 3.6}deg, #e5e7eb 0deg)` }}>
                <div className="grid h-[70px] w-[70px] place-items-center rounded-full bg-white text-center"><span className="pf-display text-[28px] font-black leading-none" style={{ color: ink }}><span data-fx="count" data-to={score.total}>{score.total}</span><span className="block text-[11px] font-normal text-gray-500">/100</span></span></div>
              </div>
            </div>
            <div className="mt-4 space-y-3">
              {score.parts.map((pt) => (
                <div key={pt.label}>
                  <div className="flex justify-between text-[14px]"><span className="font-bold">{pt.label}</span><span className="text-gray-600">{pt.points} / {pt.max}</span></div>
                  <div className="mt-1 h-2 rounded bg-gray-200"><div data-fx="bar" className="h-2 rounded" style={{ width: `${Math.round((pt.points / pt.max) * 100)}%`, background: acc }} /></div>
                </div>
              ))}
            </div>
            {/* customers who like the place pass it on: the cheapest new customers there are */}
            <div className="mt-auto pt-5">
              <div className="rounded-xl bg-[#f6f5f1] p-4">
                <p className="text-[14.5px] font-black">Been here? Help {b.name.length > 28 ? "them" : b.name}</p>
                <p className="mt-0.5 text-[12.5px] text-gray-600">{rcPhase() === "open" ? "Vote, review, or share it with friends." : "Leave a review or share it with friends."}</p>
                <div className={`mt-3 grid gap-2 text-[13px] font-bold ${rcPhase() === "open" ? "grid-cols-2" : "grid-cols-1"}`}>
                  {rcPhase() === "open" && <a data-track="vote" href={voteLink(site.domain, b)} className="rounded-lg py-2 text-center text-white hover:opacity-90" style={{ background: acc }}><Ic n="trophy" size={14} className="mr-1 -translate-y-px" />Vote</a>}
                  <a href="#review" className="rounded-lg py-2 text-center text-white hover:opacity-90" style={{ background: ink }}>★ Review</a>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 text-[13px] font-bold">
                  <a data-track="share_facebook" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`} target="_blank" rel="noopener nofollow" className="rounded-lg bg-[#1877f2] py-2 text-center text-white hover:opacity-90">Facebook</a>
                  <a data-track="share_sms" href={`sms:?&body=${encodeURIComponent(`${b.name} in ${b.city}: phone, hours and reviews ${url}`)}`} className="rounded-lg bg-white py-2 text-center ring-1 ring-black/10 hover:ring-black/30">Text</a>
                  <a data-track="share_email" href={`mailto:?subject=${encodeURIComponent(b.name)}&body=${encodeURIComponent(`${b.name} in ${b.city}: phone, hours and reviews ${url}`)}`} className="rounded-lg bg-white py-2 text-center ring-1 ring-black/10 hover:ring-black/30">Email</a>
                </div>
              </div>
            </div>
          </section>
        </div>
        {embed && b.address && (
          <section className="relative overflow-hidden rounded-2xl shadow-sm ring-1 ring-black/5" aria-label={`Map of ${b.name}`}>
            <iframe title={`Map of ${b.name}`} src={embed} loading="lazy" className="block h-[260px] w-full border-0 md:h-[300px]" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-3 bg-gradient-to-t from-black/70 to-transparent p-4 pt-12 text-white sm:flex-row sm:items-end sm:justify-between md:p-5">
              <p className="text-[15px] font-bold drop-shadow"><Ic n="pin" size={16} className="mr-1.5 -translate-y-px" />{fullAddress}</p>
              <a data-track="directions" href={mapUrl} target="_blank" rel="noopener nofollow" className="pointer-events-auto shrink-0 rounded-full bg-white px-5 py-2.5 text-center text-[14.5px] font-black" style={{ color: ink }}>Get directions ›</a>
            </div>
          </section>
        )}

        {/* 3. about */}
        {(about || deals.length > 0 || story || proRow || b.article_slug) && (
          <section data-fx="reveal" className={card} aria-labelledby="h-about">
            <h2 id="h-about" className={h2} style={{ color: ink }}>About {b.name}</h2>
            {about && <p className="mt-3 max-w-[820px] whitespace-pre-line text-[16.5px] leading-relaxed text-gray-800">{about}</p>}
            {!b.description && about && <p className="mt-1 text-[12.5px] text-gray-500">Summary based on the public listing. Is this your business? <a href={`/directory/join?b=${b.slug}`} className="underline">Claim it</a> to write your own.</p>}
            {b.article_slug && <p className="mt-3"><a href={`/${b.article_slug}`} className="font-bold underline" style={{ color: acc }}>Read the Business Spotlight profile ›</a></p>}
            {deals.map((d) => (
              <div key={d.id} className="mt-5 rounded-xl border-2 border-dashed bg-white p-5" style={{ borderColor: acc }}>
                <p className="text-[12px] font-black uppercase tracking-[.18em]" style={{ color: acc }}>🏷 Deal · until {new Date(d.expires_at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}</p>
                <p className="mt-1 text-[21px] font-black">{d.title}</p>
                {d.details && <p className="mt-1 text-[15px] text-gray-700">{d.details}</p>}
                {d.code && <p className="mt-2 inline-block rounded border-2 border-dashed px-3 py-1 font-mono text-[16px] font-bold" style={{ borderColor: acc }}>{d.code}</p>}
              </div>
            ))}
            {story && (
              <div className="mt-5 overflow-hidden rounded-xl bg-[#f6f5f1] sm:flex">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {story.featured_image && <img src={story.featured_image} alt={story.title} className="h-44 w-full object-cover sm:h-auto sm:w-52" loading="lazy" />}
                <div className="p-5">
                  <p className="text-[12px] font-black uppercase tracking-[.16em]" style={{ color: acc }}>Meet the owner</p>
                  <h3 className="mt-1 text-[19px] font-black leading-snug">{story.title}</h3>
                  {story.summary && <p className="mt-2 line-clamp-3 text-[15px] text-gray-700">{story.summary}</p>}
                  <a href={`/${story.category}/${story.slug}`} className="mt-3 inline-block text-[15px] font-bold underline">Read the interview in {site.name} ›</a>
                </div>
              </div>
            )}
            {proRow ? (
              <>
                <div className="mt-6 grid items-stretch gap-5 md:grid-cols-2">
                  {glance.length > 0 && (
                    <div className="rounded-xl bg-[#f6f5f1] p-5">
                      <h3 className="pf-display text-[20px] font-black" style={{ color: ink }}>At a Glance</h3>
                      <dl className="mt-3 divide-y divide-black/5 text-[14.5px]">
                        {glance.map(([ic, k, v]) => <div key={k} className="flex items-center justify-between gap-4 py-2"><dt className="shrink-0 font-bold"><span aria-hidden className="mr-2">{ic}</span>{k}</dt><dd className="min-w-0 truncate text-right text-gray-700" title={v}>{v}</dd></div>)}
                      </dl>
                    </div>
                  )}
                  {(prof.services?.length || areas.length || langs.length) ? (
                    <div className="rounded-xl bg-[#f6f5f1] p-5">
                      {prof.services?.length ? (<>
                        <h3 className="pf-display text-[20px] font-black" style={{ color: ink }}>Services</h3>
                        {prof.services.map((sv) => <div key={sv.name} className="mt-3"><div className="flex justify-between gap-3 text-[14.5px] font-bold"><span className="truncate">{sv.name}</span><span>{sv.pct}%</span></div><div className="mt-1 h-2 rounded bg-white"><div className="h-2 rounded" style={{ width: `${sv.pct}%`, background: acc }} /></div></div>)}
                      </>) : null}
                      {areas.length > 0 && (<><h3 className={`text-[14px] font-black uppercase tracking-[.12em] text-gray-500 ${prof.services?.length ? "mt-5" : ""}`}>Areas served</h3><ul className="mt-2 flex flex-wrap gap-1.5">{areas.map((a) => <li key={a} className="rounded-full bg-white px-3 py-1 text-[13px] font-semibold ring-1 ring-black/5">{a}</li>)}</ul></>)}
                      {langs.length > 0 && (<><h3 className="mt-4 text-[14px] font-black uppercase tracking-[.12em] text-gray-500">Languages</h3><ul className="mt-2 flex flex-wrap gap-1.5">{langs.map((a) => <li key={a} className="rounded-full bg-white px-3 py-1 text-[13px] font-semibold ring-1 ring-black/5">{a}</li>)}</ul></>)}
                    </div>
                  ) : null}
                </div>
                <p className="mt-3 text-[12.5px] text-gray-500">✓ Verified Pro: these details come from the owner.</p>
              </>
            ) : null}
          </section>
        )}

        {/* 4. owner & team */}
        {ownerOrTeam ? (
          <section data-fx="reveal" className={card} aria-labelledby="h-owner">
            <h2 id="h-owner" className={h2} style={{ color: ink }}>{prof.owner ? "Meet the Owner & Team" : "Our Team"}</h2>
            <div className={`mt-5 grid gap-8 ${prof.owner && prof.team?.length ? "lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]" : ""}`}>
              {prof.owner && (
                <div className="flex gap-5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {prof.owner.photo || (b as { logo_url?: string | null }).logo_url ? <img src={prof.owner.photo || (b as { logo_url?: string | null }).logo_url!} alt={prof.owner.name} className={`h-28 w-28 shrink-0 rounded-2xl ${prof.owner.photo ? "object-cover" : "bg-white object-contain p-1 ring-1 ring-black/10"}`} loading="lazy" /> : <span className="grid h-28 w-28 shrink-0 place-items-center rounded-2xl text-[36px] font-black text-white" style={{ background: ink }}>{prof.owner.name.slice(0, 1)}</span>}
                  <div className="min-w-0">
                    <p className="pf-display text-[21px] font-black leading-tight">{prof.owner.name}</p>
                    {prof.owner.role && <p className="text-[14px] text-gray-600">{prof.owner.role}</p>}
                    {prof.owner.quote && <p className="mt-3 text-[15.5px] italic leading-snug text-gray-800"><span className="pf-display mr-1 text-[26px] leading-none" style={{ color: acc }}>“</span>{prof.owner.quote}”</p>}
                    {interview && <a href={`/${interview.slug}`} className="mt-3 inline-block text-[14.5px] font-bold" style={{ color: acc }}>Read the interview in {site.name} ›</a>}
                  </div>
                </div>
              )}
              {prof.team?.length ? (
                <ul className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">{prof.team.map((t) => (
                  <li key={t.name} className="text-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {t.photo ? <img src={t.photo} alt={t.name} className="mx-auto h-20 w-20 rounded-full object-cover" loading="lazy" /> : <span className="mx-auto grid h-20 w-20 place-items-center rounded-full text-[22px] font-black text-white" style={{ background: acc }}>{t.name.slice(0, 1)}</span>}
                    <p className="mt-2 text-[14.5px] font-bold leading-tight">{t.name}</p>
                    {t.role && <p className="text-[12.5px] leading-tight text-gray-600">{t.role}</p>}
                    {t.years ? <p className="text-[12.5px] text-gray-500">{t.years} year{t.years === 1 ? "" : "s"}</p> : null}
                  </li>
                ))}</ul>
              ) : null}
            </div>
          </section>
        ) : null}

        {/* the business's story: timeline and news */}
        {(timeline.length >= 2 || news.length > 0) && (
          <div className={`grid items-stretch gap-5 ${timeline.length >= 2 && news.length > 0 ? "md:grid-cols-2" : ""}`}>
            {timeline.length >= 2 && (
              <section data-fx="reveal" className={card} aria-labelledby="h-timeline">
                <h2 id="h-timeline" className={h2} style={{ color: ink }}>Our Timeline</h2>
                <ol className="relative mt-4 space-y-4 border-l-2 pl-6" style={{ borderColor: `${acc}55` }}>
                  {timeline.map((t, i) => (
                    <li key={i} className="relative">
                      <span className="absolute -left-[33px] top-1 h-4 w-4 rounded-full border-4 bg-white" style={{ borderColor: acc }} />
                      <p className="text-[13px] font-black uppercase tracking-wider" style={{ color: acc }}>{t.when.getUTCMonth() === 0 && t.when.getUTCDate() === 1 && t.text.startsWith("Founded") ? t.when.getUTCFullYear() : t.when.toLocaleDateString("en-US", { month: "short", year: "numeric" })}</p>
                      <p className="text-[15.5px] font-semibold">{t.href ? <a href={t.href} className="hover:underline">{t.text}</a> : t.text}</p>
                    </li>
                  ))}
                </ol>
              </section>
            )}
            {news.length > 0 && (
              <section data-fx="reveal" className={card} aria-labelledby="h-news">
                <h2 id="h-news" className={h2} style={{ color: ink }}>In the News</h2>
                <ul className="mt-4 space-y-2.5">
                  {news.map((n) => <li key={n.slug} className="rounded-lg border-l-4 bg-[#f6f5f1] p-3" style={{ borderColor: acc }}><a href={`/${n.category}/${n.slug}`} className="font-bold hover:underline">{n.title}</a><span className="block text-[12.5px] text-gray-500">{new Date(n.published_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} · {site.name}</span></li>)}
                </ul>
              </section>
            )}
          </div>
        )}

        {/* 5. Readers' Choice */}
        {rcPhase() === "open" && (
          <a data-spot href={voteLink(site.domain, b)} className="flex flex-col items-start gap-4 rounded-2xl p-6 text-white shadow-sm md:flex-row md:items-center md:justify-between md:p-8" style={{ background: acc }}>
            <div>
              <p className="pf-display text-[26px] font-black leading-tight md:text-[30px]"><Ic n="trophy" size={26} className="mr-2 -translate-y-1" />Vote for {b.name.length > 30 ? "us" : b.name}: Readers&apos; Choice {RC_YEAR}</p>
              <p className="mt-1 text-[15px] opacity-90">Best {(cat?.name || "businesses").toLowerCase()} in {b.city} · voting closes {rcDate(RC_CLOSES)}</p>
            </div>
            <span className="shrink-0 rounded-full bg-white px-7 py-3 text-[15px] font-black" style={{ color: acc }}>Cast your vote ›</span>
          </a>
        )}

        {/* 6. reviews */}
        <section data-fx="reveal" className={card} id="reviews" aria-labelledby="h-reviews">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="h-reviews" className={h2} style={{ color: ink }}>Reviews of {b.name}</h2>
            {reviews.length > 0 && <p className="text-[14px] text-gray-500">{b.rating_count} verified review{b.rating_count === 1 ? "" : "s"}</p>}
          </div>
          {reviews.length > 0 && (() => {
            const avg = (k: "q_quality" | "q_time" | "q_value") => { const v = reviews.map((r) => r[k]).filter((n): n is number => !!n); return v.length ? v.reduce((a, n) => a + n, 0) / v.length : null; };
            const rec = reviews.filter((r) => r.recommend !== null), recPct = rec.length ? Math.round((rec.filter((r) => r.recommend).length / rec.length) * 100) : null;
            const dist = [5, 4, 3, 2, 1].map((n) => [n, reviews.filter((r) => r.rating === n).length] as const);
            const subs = ([["Quality", avg("q_quality")], ["On time", avg("q_time")], ["Value", avg("q_value")]] as const).filter(([, v]) => v !== null);
            return (
              <div className="mt-5 grid gap-6 rounded-xl bg-[#f6f5f1] p-5 sm:grid-cols-[140px_1fr_1fr]">
                <div className="text-center"><p className="pf-display text-[52px] font-black leading-none" style={{ color: acc }}>{(rating || 0).toFixed(1)}</p><p className="text-[13px] text-gray-500">out of 5</p><p className="mt-1 text-amber-500">{"★".repeat(Math.round(rating || 0))}<span className="text-gray-300">{"★".repeat(5 - Math.round(rating || 0))}</span></p></div>
                <div className="space-y-1.5">{dist.map(([n, c]) => <div key={n} className="flex items-center gap-2 text-[13px]"><span className="w-7">{n} ★</span><span className="h-2 flex-1 rounded bg-white"><span className="block h-2 rounded" style={{ width: `${reviews.length ? (c / reviews.length) * 100 : 0}%`, background: acc }} /></span><span className="w-6 text-right text-gray-500">{c}</span></div>)}</div>
                <div className="space-y-1.5 text-[13.5px]">
                  {subs.map(([k, v]) => <div key={k} className="flex items-center gap-2"><span className="w-20 font-semibold">{k}</span><span className="h-2 flex-1 rounded bg-white"><span className="block h-2 rounded" style={{ width: `${(Number(v) / 5) * 100}%`, background: ink }} /></span><span className="w-8 text-right">{Number(v).toFixed(1)}</span></div>)}
                  {recPct !== null && <p className="pt-1 font-bold">{recPct}% would recommend</p>}
                  {!subs.length && recPct === null && <p className="text-gray-500">Detailed ratings appear as readers add them.</p>}
                </div>
              </div>
            );
          })()}
          {reviews.length ? (
            <ul className="mt-5 grid gap-4 md:grid-cols-2">
              {reviews.map((r) => (
                <li key={r.id} className="rounded-xl border border-gray-100 bg-white p-4" style={{ borderLeft: `4px solid ${acc}` }}>
                  <p className="text-amber-500">{"★".repeat(r.rating)}<span className="text-gray-300">{"★".repeat(5 - r.rating)}</span></p>
                  {(r.service || r.recommend !== null) && <p className="mt-1 flex flex-wrap gap-2 text-[12.5px]">{r.service && <span className="rounded bg-gray-100 px-2 py-0.5 font-semibold">Service: {r.service}</span>}{r.recommend !== null && <span className={`rounded px-2 py-0.5 font-semibold ${r.recommend ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>{r.recommend ? "Recommends" : "Doesn't recommend"}</span>}</p>}
                  <p className="mt-1 text-[15.5px] text-gray-800">{r.body}</p>
                  <p className="mt-1.5 text-[13px] text-gray-500">{r.name} · {new Date(r.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} · Verified email</p>
                  {r.owner_reply && <p className="mt-2 rounded-lg bg-gray-50 p-3 text-[14.5px]"><b>Owner&apos;s reply:</b> {r.owner_reply}</p>}
                  <form action="/api/directory/review-report" method="post" className="mt-1.5"><input type="hidden" name="id" value={r.id} /><input type="hidden" name="back" value={`/directory/listing/${b.slug}`} /><button className="text-[12px] text-gray-400 underline hover:text-gray-700">Report this review</button></form>
                </li>
              ))}
            </ul>
          ) : <p className="mt-3 text-[16px] text-gray-600">No reviews yet. Be the first to review {b.name}.</p>}
          <div className="mt-6"><WriteReview acc={acc}><ReviewForm slug={b.slug} name={b.name} acc={acc} /></WriteReview></div>
        </section>

        {/* 7. ask AI · message */}
        <div className={`grid items-stretch gap-5 ${canMessage ? "lg:grid-cols-2" : ""} [&>section]:mt-0`}>
          <AskBiz slug={b.slug} name={b.name} acc={acc} hasHours={!!b.hours} hasReviews={b.rating_count > 0} canMessage={canMessage} />
          {canMessage && (
            <section className={`${card} scroll-mt-24`} id="message" aria-labelledby="h-message">
              <h2 id="h-message" className={h2} style={{ color: ink }}>Message / Request a Quote</h2>
              <p className="mb-3 mt-1 text-[14.5px] text-gray-600">Ask a question or request a quote. Your message goes straight to the owner; it&apos;s free.</p>
              <SiteContact slug={b.slug} acc={acc} enabled endpoint="/api/directory/message" />
            </section>
          )}
        </div>

        {/* 8. questions */}
        <section className={card} aria-labelledby="h-faq">
          <h2 id="h-faq" className={h2} style={{ color: ink }}>Questions about {b.name}</h2>
          <div className="mt-4 divide-y divide-gray-100 border-y border-gray-100">
            {faqs.map(([q, a]) => (
              <details key={q} className="biz-faq group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[16px] font-bold">
                  <span>{q}</span>
                  <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 transition-transform duration-300 group-open:rotate-180" style={{ color: acc }}><path d="m6 9 6 6 6-6" /></svg>
                </summary>
                <p className="biz-faq-body pb-4 pr-8 text-[15px] leading-relaxed text-gray-700">{a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* 9. owners · email alerts */}
        <section className="grid gap-6 rounded-2xl p-6 text-white shadow-sm md:p-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]" style={{ background: ink }} aria-labelledby="h-owners">
          <div>
            {!b.claimed && views30 >= 3 && <p className="mb-4 inline-block rounded-lg bg-white/10 px-3 py-2 text-[14px] font-bold ring-1 ring-white/20">👀 {views30} people viewed this business on {site.name} in the last 30 days.</p>}
            <h2 id="h-owners" className="pf-display text-[26px] font-black leading-tight">{b.claimed ? "Is this your business?" : "Is this your business? Claim it free."}</h2>
            <p className="mt-2 max-w-[560px] text-[15px] opacity-90">{b.claimed ? (pro ? "Update your details, photos and services, or stay at the top of your town's list with Business Spotlight." : "Get Verified Pro ($9/month): a ✓ Verified mark, your team and services, a Book online button and ready-written review replies.") : "Claim it and your page opens to Google and AI assistants like ChatGPT, with your details, photos, logo and replies to reviews. Free, in two minutes."}</p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <a href={b.claimed ? (pro ? `/directory/join?b=${b.slug}` : "/directory/owner") : `/directory/join?b=${b.slug}`} className="rounded-full px-5 py-2.5 text-[14.5px] font-black shadow" style={{ background: acc }}>{b.claimed ? (pro ? "Update or upgrade ›" : "Get Verified Pro ›") : "Claim your business ›"}</a>
              <a href={`/directory/deal?b=${b.slug}`} className="rounded-full bg-white/10 px-4 py-2.5 text-[14px] font-bold ring-1 ring-white/25 hover:bg-white/15">🏷 Post a deal ($19)</a>
              <a href={`/api/directory/qr?b=${b.slug}&format=sign`} target="_blank" rel="noopener" className="rounded-full bg-white/10 px-4 py-2.5 text-[14px] font-bold ring-1 ring-white/25 hover:bg-white/15">Free “Review us” QR sign</a>
            </div>
            <p className="mt-4 rounded-lg bg-white/10 px-3 py-2.5 text-[14px] ring-1 ring-white/15"><b>Tip:</b> ask every customer to {rcPhase() === "open" ? "vote, review and share" : "review and share"} this page. Put the free QR sign on your counter, or text them the link: {url.replace(/^https:\/\//, "")}</p>
            {b.claimed && <a href="/directory/owner" className="mt-4 block text-[14px] font-bold underline">Owner? Open your dashboard: views, calls, Google &amp; ChatGPT ›</a>}
            <p className="mt-3 text-[13px] opacity-75">Something wrong? <a href={`/contact?subject=${encodeURIComponent(`Directory correction: ${b.name}`)}`} className="underline">Report a change</a></p>
            <div className="mt-2 text-[13px]"><RemoveRequest slug={b.slug} name={b.name} /></div>
            {spot && (
              <div className="mt-5 rounded-xl bg-white p-4 text-gray-900">
                <p className="text-[14px] font-black">Badge for your website</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/directory/badge?b=${b.slug}`} alt={`Featured on ${site.name}`} width={264} height={90} className="mt-2" />
                <textarea readOnly value={badge} className="mt-2 h-20 w-full rounded border p-2 font-mono text-[11px]" aria-label="Badge code" />
              </div>
            )}
          </div>
          <div className="self-start text-gray-900"><FollowBox slug={b.slug} name={b.name} acc={acc} /></div>
        </section>

        {/* 10. more in town, nearby */}
        {others.length > 0 && (
          <section aria-labelledby="h-more">
            <h2 id="h-more" className={h2} style={{ color: ink }}>More {cat?.name.toLowerCase()} in {b.city}</h2>
            <div className="mt-5 grid gap-5 md:grid-cols-2">{others.map((x) => <BizCard key={x.id} b={x} acc={acc} />)}</div>
            <p className="mt-4"><a href={`/directory/${b.city_slug}/${b.category}`} className="font-bold underline">All {cat?.name.toLowerCase()} in {b.city} ›</a></p>
          </section>
        )}
        {near.length > 0 && (
          <section aria-labelledby="h-near">
            <h2 id="h-near" className="pf-display text-[20px] font-black" style={{ color: ink }}>Nearby</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {near.map((x) => <li key={x.id}><a href={bizHref(x)} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[14px] shadow-sm ring-1 ring-black/5 hover:ring-black/20"><b>{x.name}</b><span className="text-gray-500">{catBySlug(x.category)?.icon} {x.miles < 0.1 ? "next door" : `${x.miles.toFixed(1)} mi`}</span></a></li>)}
            </ul>
          </section>
        )}
        {b.source.startsWith("osm") && <OsmCredit />}
      </main>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 gap-2 border-t border-gray-200 bg-white p-2 shadow-[0_-6px_20px_rgba(0,0,0,.12)] lg:hidden" aria-label="Quick actions">
        {b.phone ? <a data-track="call" href={`tel:${b.phone.replace(/[^\d+]/g, "")}`} className="rounded-xl py-3 text-center text-[14.5px] font-black text-white" style={{ background: acc }}><Ic n="phone" size={16} className="mr-1.5" />Call</a> : <a href="#review" className="rounded-xl border border-gray-300 py-3 text-center text-[14.5px] font-bold">☆ Review</a>}
        <a href={canMessage ? "#message" : "#review"} className="rounded-xl border border-gray-300 py-3 text-center text-[14.5px] font-bold">{canMessage ? "Message" : "Review"}</a>
        {b.address ? <a data-track="directions" href={mapUrl} target="_blank" rel="noopener nofollow" className="rounded-xl border border-gray-300 py-3 text-center text-[14.5px] font-bold"><Ic n="pin" size={16} className="mr-1.5" />Directions</a> : <a href="#ask" className="rounded-xl border border-gray-300 py-3 text-center text-[14.5px] font-bold">✨ Ask AI</a>}
      </nav>
      <style dangerouslySetInnerHTML={{ __html: `.biz-btn{transition:transform .2s ease,box-shadow .2s ease}.biz-btn:hover{transform:translateY(-2px);box-shadow:0 10px 24px -10px rgba(0,0,0,.6)}.biz-faq summary::-webkit-details-marker{display:none}.biz-faq[open] .biz-faq-body,.biz-reveal{animation:bizIn .28s ease-out}@keyframes bizIn{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){.biz-faq[open] .biz-faq-body,.biz-reveal{animation:none}}` }} />
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
