import DirectoryNav from "@/components/directory/DirectoryNav";
import DirBannerView from "@/components/directory/DirBannerView";
import { mdStrip } from "@/lib/markdown-lite";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { rcPhase, voteLink, rcDate, RC_YEAR, RC_CLOSES } from "@/lib/readers-choice";
import { plaqueTier, TIER_LABEL } from "@/lib/plaque";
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
import AskQuestion from "@/components/directory/AskQuestion";
import { answeredQuestions } from "@/lib/business-qa";
import { approvedPhotos } from "@/lib/customer-photos";
import { badgesFor } from "@/lib/badge-list";
import { upcomingEvents, eventLd } from "@/lib/business-events";
import CustomerPhotoUpload from "@/components/directory/CustomerPhotoUpload";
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
  const glance = ([["Founded", prof.founded ? `${prof.founded} · ${new Date().getFullYear() - prof.founded} yrs` : ""], ["Team size", prof.employees], ["Price range", prof.price_range], ["Hourly rate", prof.hourly], ["Minimum job", prof.min_project], ["Payment", prof.payment], ["Licences & insurance", prof.licenses]] as Array<[string, string | undefined]>).filter(([, v]) => v);
  const areas = (prof.areas || "").split(/,\s*/).filter(Boolean);
  const langs = (prof.languages || "").split(/,\s*/).filter(Boolean);
  const about = b.description ? mdStrip(b.description) : (b as { auto_summary?: string | null }).auto_summary || null;
  const logo = (b as { logo_url?: string | null }).logo_url || null;
  const bookingUrl = pro ? (b as { booking_url?: string | null }).booking_url || null : null;
  const rcOpen = rcPhase() === "open";
  const plaque = await plaqueTier(site.slug, b).catch(() => null);
  const tel = b.phone ? `tel:${b.phone.replace(/[^\d+]/g, "")}` : null;
  const shareText = `${b.name} in ${b.city}: phone, hours and reviews ${url}`;
  // a newspaper feature: full-width bands, alternating paper and cream, one rhythm for all
  const [qa, cphotos, events] = await Promise.all([answeredQuestions(b.id).catch(() => []), approvedPhotos(b.id).catch(() => []), upcomingEvents({ businessId: b.id }, 5).catch(() => [])]);
  const band = "biz-band border-t border-black/[.07]";
  const wrap = "mx-auto max-w-[1200px] px-4 py-12 md:py-16";
  const h2 = "pf-display text-[30px] font-black leading-[1.08] tracking-tight md:text-[38px]";
  const Head = ({ k, id, children }: { k: string; id: string; children: React.ReactNode }) => (
    <header className="mb-8 md:mb-10" data-k={k}><h2 id={id} className={h2} style={{ color: ink }}>{children}</h2></header>
  );

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <BizTracker slug={b.slug} />
      <ProfileFx />
      <Header site={site} />
      <DirectoryNav site={site} />
      <main className="pb-20 lg:pb-0">
        {/* 1. the front page of the business */}
        <section className="biz-hero relative overflow-hidden text-white" style={{ background: ink }}>
          <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(900px 420px at 85% 0%, ${acc}55, transparent 60%), radial-gradient(700px 380px at 0% 100%, #00000055, transparent 60%)` }} />
          <div className="relative mx-auto max-w-[1200px] px-4 pb-12 pt-4 md:pb-16">
            <div className="text-white/80 [&_a]:text-white/80"><Crumbs domain={site.domain} items={[["Directory", "/directory"], [b.city, `/directory/${b.city_slug}`], [cat?.name || "Businesses", `/directory/${b.city_slug}/${b.category}`], [b.name, bizHref(b)]]} /></div>
            <div className="mt-6 space-y-3 [&>*]:text-gray-900">
              <AiFoundBanner kind="listing" acc={acc} ink={ink} claimHref={b.claimed ? undefined : `/directory/join?b=${b.slug}`} />
              {searchParams.alerts && <p className="rounded-xl bg-green-50 p-4 font-semibold text-green-800">{searchParams.alerts === "on" ? `Alerts are on: you'll hear about new deals and news from ${b.name}.` : "Alerts are off. You won't get more emails about this business."}</p>}
              {searchParams.reviewed && <p className="rounded-xl bg-green-50 p-4 font-semibold text-green-800">Thanks! Check your email and click the link to publish your review.</p>}
              {searchParams.confirmed && <p className="rounded-xl bg-green-50 p-4 font-semibold text-green-800">Your review is published. Thank you!</p>}
            </div>
            {/^(qr|sticker_)/.test(searchParams.utm_source || "") && (
              <div className="mt-6 rounded-2xl bg-white/10 p-5 ring-1 ring-white/20 backdrop-blur md:p-6">
                <p className="pf-display text-[24px] font-black leading-tight">Thanks for scanning</p>
                <p className="mt-1 text-[15px] text-white/85">Been to {b.name}? A short review helps your neighbours, and the owner reads every one.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a href="#review" className="biz-btn rounded-full px-5 py-2.5 text-[15px] font-black" style={{ background: acc }}><Ic n="star" size={16} className="mr-1.5 -translate-y-px" />Leave a review</a>
                  {canMessage && <a href="#message" className="biz-btn rounded-full bg-white px-5 py-2.5 text-[15px] font-black" style={{ color: ink }}><Ic n="message" size={16} className="mr-1.5 -translate-y-px" />Ask for a quote</a>}
                  {tel && <a data-track="call" href={tel} className="biz-btn rounded-full border border-white/50 px-5 py-2.5 text-[15px] font-bold"><Ic n="phone" size={16} className="mr-1.5 -translate-y-px" />Call</a>}
                </div>
              </div>
            )}
            <div data-fx="reveal" className="mt-8 grid items-center gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
              <div>
                <p className="text-[16px] font-bold text-white/80">{cat?.name || "Local business"} in {b.address ? "" : "and around "}{b.city}, {site.stateAbbr}</p>
                <div className="mt-4 flex items-center gap-4">
                  {logo && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={logo} alt={`${b.name} logo`} className="h-16 w-16 shrink-0 rounded-full bg-white object-contain p-1.5 shadow-lg md:h-20 md:w-20" />
                  )}
                  <h1 className="pf-display text-[40px] font-black leading-[1] tracking-tight md:text-[64px]">{b.name}</h1>
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[15px]">
                  {pro ? <span title="Verified Pro: owner-verified profile" className="rounded-full bg-emerald-700 px-3 py-1 text-[12.5px] font-black text-white">✓ Verified</span> : b.claimed ? <span className="rounded-full bg-white/15 px-3 py-1 text-[12.5px] font-bold">✓ Claimed by owner</span> : null}
                  <span className="[&_*]:!text-white/90"><Stars value={rating} count={b.rating_count} size={18} /></span>
                  {status && <span className="font-bold"><span className={`mr-2 inline-block h-2.5 w-2.5 rounded-full ${status.open ? "biz-pulse bg-emerald-400" : "bg-white/40"}`} />{status.label}</span>}
                </div>
                {about && <p className="mt-5 line-clamp-3 max-w-[620px] text-[17px] leading-relaxed text-white/85">{about}</p>}
                {badges.length > 0 && (
                  <ul className="mt-5 flex flex-wrap gap-2">
                    {badges.map(([ic, label]) => <li key={label} className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-3 py-1 text-[12.5px] font-bold text-white/90"><Ic n={ic} size={13} />{label}</li>)}
                  </ul>
                )}
                <div className="mt-8 max-w-[560px]">
                  {tel ? (
                    <a data-track="call" href={tel} className="biz-btn pf-call flex items-center justify-center gap-2 rounded-xl py-4 text-[18px] font-black text-white shadow-lg" style={{ background: acc }}><Ic n="phone" />Call {b.phone}</a>
                  ) : b.website ? (
                    <a data-track="website" href={b.website} target="_blank" rel={spot ? "sponsored noopener" : "nofollow noopener"} className="biz-btn flex items-center justify-center gap-2 rounded-xl py-4 text-[18px] font-black text-white shadow-lg" style={{ background: acc }}><Ic n="globe" />Visit website</a>
                  ) : null}
                  <div className={`mt-3 grid gap-3 ${secondary.length === 3 ? "grid-cols-3" : secondary.length === 2 ? "grid-cols-2" : "grid-cols-1"}`}>
                    {secondary.map((x) => (
                      <a key={x.k} href={x.href} {...(x.track ? { "data-track": x.track } : {})} {...(x.ext ? { target: "_blank", rel: x.k === "web" && spot ? "sponsored noopener" : "nofollow noopener" } : {})}
                        className="biz-btn flex items-center justify-center gap-1.5 rounded-xl border border-white/30 bg-white/5 py-3 text-[14.5px] font-bold hover:bg-white/15"><Ic n={x.icon} size={16} />{x.label}</a>
                    ))}
                  </div>
                  <p className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[14px] font-bold text-white/85">
                    {bookingUrl && <a data-track="booking" href={bookingUrl} target="_blank" rel="nofollow noopener" className="underline-offset-4 hover:underline"><Ic n="calendar" size={15} className="mr-1.5 -translate-y-px" />Book online</a>}
                    {(b as { ai_status?: string | null }).ai_status === "active" && b.hours && <a href={`/embed/assistant/${b.slug}?book=1`} className="underline-offset-4 hover:underline"><Ic n="calendar" size={15} className="mr-1.5 -translate-y-px" />Book an appointment</a>}
                    <a href="#ask" className="underline-offset-4 hover:underline">Ask AI about this business</a>
                    {esOn(site.stateAbbr) && <a href={`${bizHref(b)}/es`} hrefLang="es" className="underline-offset-4 hover:underline">Ver en español</a>}
                    {siteLive && <a href={`/b/${bsite!.slug}`} className="underline-offset-4 hover:underline">Visit {b.name}&apos;s own page</a>}
                  </p>
                </div>
              </div>
              <figure className="pf-photo relative aspect-[4/3] overflow-hidden rounded-2xl shadow-2xl ring-1 ring-white/15" style={{ background: ink }}>
                {b.photo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={b.photo_url} alt={b.name} className="absolute inset-0 h-full w-full object-cover" />
                ) : (
                  // no photo of their own: a drawn storefront with their name, never a random stock photo
                  <StorefrontArt name={b.name} icon={cat?.icon || "🏪"} ink={ink} acc={acc} />
                )}
                {spot && <span className="absolute left-0 top-4 px-4 py-1.5 text-[13px] font-black uppercase tracking-wider text-white shadow" style={{ background: acc }}>★ Featured</span>}
                {!b.photo_url && b.claimed && <a href="/directory/owner" className="absolute bottom-3 right-3 rounded-full bg-white/90 px-3 py-1 text-[11.5px] font-bold" style={{ color: ink }}>Owner? Add your photos</a>}
              </figure>
            </div>
          </div>
        </section>

        {/* 2. the facts: contact, hours, Express Score */}
        <section className={`${band} bg-white`} aria-label="Contact, hours and Express Score">
          <div className={wrap}>
            <div className="grid gap-10 md:grid-cols-3 md:gap-0 md:divide-x md:divide-black/10">
              <div className="flex flex-col md:pr-8" data-spot>
                <h2 id="h-contact" className="pf-display text-[26px] font-black" style={{ color: ink }}>Contact</h2>
                <dl className="mt-5 space-y-3.5 text-[15.5px]">
                  {b.phone && <div className="flex items-start gap-3"><dt aria-hidden style={{ color: acc }}><Ic n="phone" /></dt><dd><a data-track="call" href={tel!} className="font-bold hover:underline" style={{ color: ink }}>{b.phone}</a></dd></div>}
                  {host && <div className="flex items-start gap-3"><dt aria-hidden style={{ color: acc }}><Ic n="globe" /></dt><dd className="min-w-0"><a data-track="website" href={b.website!} target="_blank" rel={spot ? "sponsored noopener" : "nofollow noopener"} className="break-all underline underline-offset-4">{host}</a></dd></div>}
                  <div className="flex items-start gap-3"><dt aria-hidden style={{ color: acc }}><Ic n="pin" /></dt><dd>{b.address ? fullAddress : `Serves ${b.city}, ${site.stateAbbr} area`}</dd></div>
                  {(b.facebook || b.instagram) && <div className="flex items-start gap-3"><dt aria-hidden style={{ color: acc }}><Ic n="share" /></dt><dd className="flex gap-4">{b.facebook && <a href={b.facebook} target="_blank" rel="nofollow noopener" className="underline underline-offset-4">Facebook</a>}{b.instagram && <a href={b.instagram} target="_blank" rel="nofollow noopener" className="underline underline-offset-4">Instagram</a>}</dd></div>}
                </dl>
                <div className="mt-auto flex items-center gap-4 pt-6">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/directory/qr?b=${b.slug}`} alt={`QR code for ${b.name}`} className="h-[76px] w-[76px] rounded-lg ring-1 ring-black/10" loading="lazy" />
                  <p className="text-[13.5px] leading-snug text-gray-600">Scan to open this page on your phone, or save it for later.</p>
                </div>
              </div>
              <div className="flex flex-col md:px-8">
                <h2 id="h-hours" className="pf-display text-[26px] font-black" style={{ color: ink }}>Hours</h2>
                {status && <p className={`mt-1 text-[14.5px] font-bold ${status.open ? "text-emerald-700" : "text-gray-600"}`}>{status.label}</p>}
                {week ? (
                  <table className="mt-4 w-full text-[15px]">
                    <tbody>
                      {DAY_NAMES.map((d, i) => (
                        <tr key={d} className={i === status?.today ? "font-black" : "text-gray-700"}>
                          <td className="whitespace-nowrap border-b border-dashed border-black/10 py-[7px]">{i === status?.today && <span className="mr-2 inline-block h-1.5 w-1.5 -translate-y-0.5 rounded-full" style={{ background: acc }} />}{d}</td>
                          <td className="whitespace-nowrap border-b border-dashed border-black/10 py-[7px] text-right">{rangeText(week[i])}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : <p className="mt-4 whitespace-pre-line text-[15.5px] text-gray-700">{b.hours ? b.hours.replace(/;\s*/g, "\n") : "Hours not listed. Please call ahead."}</p>}
                <p className="mt-auto pt-4 text-[12.5px] text-gray-500">{b.city} local time. Holiday hours may differ; call ahead.</p>
              </div>
              <div className="flex flex-col md:pl-8">
                <div className="flex items-center justify-between gap-4">
                  <h2 id="h-score" className="pf-display text-[26px] font-black leading-tight" style={{ color: ink }}>Express Score</h2>
                  <div className="grid h-[92px] w-[92px] shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(${acc} ${score.total * 3.6}deg, #ece9e2 0deg)` }}>
                    <div className="grid h-[74px] w-[74px] place-items-center rounded-full bg-white text-center"><span className="pf-display text-[30px] font-black leading-none" style={{ color: ink }}><span data-fx="count" data-to={score.total}>{score.total}</span><span className="block text-[11px] font-normal text-gray-500">/100</span></span></div>
                  </div>
                </div>
                <div className="mt-4 space-y-3.5">
                  {score.parts.map((pt) => (
                    <div key={pt.label}>
                      <div className="flex justify-between text-[14px]"><span className="font-bold">{pt.label}</span><span className="tabular-nums text-gray-600">{pt.points} / {pt.max}</span></div>
                      <div className="mt-1.5 h-1.5 rounded-full bg-[#ece9e2]"><div data-fx="bar" className="h-1.5 rounded-full" style={{ width: `${Math.round((pt.points / pt.max) * 100)}%`, background: acc }} /></div>
                    </div>
                  ))}
                </div>
                <p className="mt-auto pt-4 text-[13px] leading-snug text-gray-600"><b>Nobody can pay for this score.</b> It comes from verified reader reviews, a complete profile and owner verification, and it orders the town&apos;s lists.</p>
              </div>
            </div>
          </div>
          {embed && b.address && (
            <div className="relative h-[260px] border-t border-black/[.07] md:h-[320px]" aria-label={`Map of ${b.name}`}>
              <iframe title={`Map of ${b.name}`} src={embed} loading="lazy" className="block h-full w-full border-0 grayscale-[35%]" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent pt-16">
                <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-4 pb-5 text-white sm:flex-row sm:items-end sm:justify-between">
                  <p className="text-[15.5px] font-bold drop-shadow"><Ic n="pin" size={16} className="mr-1.5 -translate-y-px" />{fullAddress}</p>
                  <a data-track="directions" href={mapUrl} target="_blank" rel="noopener nofollow" className="biz-btn pointer-events-auto shrink-0 rounded-full bg-white px-6 py-2.5 text-center text-[14.5px] font-black" style={{ color: ink }}>Get directions</a>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* 3. about */}
        {(about || deals.length > 0 || story || b.article_slug || (pro && (glance.length || prof.services?.length || areas.length || langs.length))) && (
          <section className={`${band} bg-[#f6f5f1]`} aria-labelledby="h-about">
            <div className={wrap}>
              <div>
                <Head k="The business" id="h-about">About {b.name}</Head>
                {about && <p className="max-w-[66ch] whitespace-pre-line text-[18px] leading-[1.7] text-gray-800">{about}</p>}
                {badgesFor(b as { badges?: string[] | null; claimed?: boolean }).length > 0 && (
                  <div className="mt-5"><div className="flex flex-wrap gap-2">{badgesFor(b as { badges?: string[] | null; claimed?: boolean }).map(([k, ic, label]) => <span key={k} className="rounded-full bg-white px-3.5 py-1.5 text-[14.5px] font-semibold shadow-sm ring-1 ring-black/10">{ic} {label}</span>)}</div><p className="mt-1.5 text-[12.5px] text-gray-500">As stated by the owner.</p></div>
                )}
                {!b.description && about && <p className="mt-2 text-[13px] text-gray-500">Summary based on the public listing. Is this your business? <a href={`/directory/join?b=${b.slug}`} className="underline">Claim it</a> to write your own.</p>}
                {b.article_slug && <p className="mt-4"><a href={`/${b.article_slug}`} className="font-bold underline underline-offset-4" style={{ color: acc }}>Read the Business Spotlight profile</a></p>}
              </div>
              {deals.length > 0 && (
                <div className="mt-8 grid gap-4 md:grid-cols-2">
                  {deals.map((d) => (
                    <div key={d.id} className="rounded-xl border-2 border-dashed bg-white p-5" style={{ borderColor: acc }}>
                      <p className="text-[14px] font-bold" style={{ color: acc }}>Deal until {new Date(d.expires_at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}</p>
                      <p className="mt-1 text-[21px] font-black">{d.title}</p>
                      {d.details && <p className="mt-1 text-[15px] text-gray-700">{d.details}</p>}
                      {d.code && <p className="mt-2 inline-block rounded border-2 border-dashed px-3 py-1 font-mono text-[16px] font-bold" style={{ borderColor: acc }}>{d.code}</p>}
                      <p className="mt-3"><a href={`/directory/coupon/${d.id}`} className="inline-block rounded-full px-4 py-2 text-[13.5px] font-black ring-1 ring-gray-300 hover:ring-gray-900">🖨 Print coupon</a></p>
                    </div>
                  ))}
                </div>
              )}
              {story && (
                <a href={`/${story.category}/${story.slug}`} className="group mt-8 grid overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-black/5 sm:grid-cols-[220px_1fr]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {story.featured_image && <img src={story.featured_image} alt={story.title} className="h-44 w-full object-cover sm:h-full" loading="lazy" />}
                  <div className="p-5">
                    <p className="text-[14px] font-bold" style={{ color: acc }}>Interview with the owner</p>
                    <h3 className="pf-display mt-1 text-[22px] font-black leading-snug">{story.title}</h3>
                    {story.summary && <p className="mt-2 line-clamp-3 text-[15px] text-gray-700">{story.summary}</p>}
                    <span className="mt-3 inline-block text-[15px] font-bold underline underline-offset-4">Read the interview in {site.name}</span>
                  </div>
                </a>
              )}
              {pro && (glance.length || prof.services?.length || areas.length || langs.length) ? (
                <>
                  <div className="mt-10 grid gap-10 md:grid-cols-2 md:gap-14">
                    {glance.length > 0 && (
                      <div>
                        <h3 className="pf-display border-b-2 pb-2 text-[22px] font-black" style={{ color: ink, borderColor: ink }}>At a Glance</h3>
                        <dl className="text-[15px]">
                          {glance.map(([k, v]) => <div key={k} className="flex items-baseline justify-between gap-4 border-b border-black/10 py-3"><dt className="shrink-0 font-bold">{k}</dt><dd className="min-w-0 truncate text-right text-gray-700" title={v}>{v}</dd></div>)}
                        </dl>
                      </div>
                    )}
                    {(prof.services?.length || areas.length || langs.length) ? (
                      <div>
                        <h3 className="pf-display border-b-2 pb-2 text-[22px] font-black" style={{ color: ink, borderColor: ink }}>{prof.services?.length ? "Services" : "Where they work"}</h3>
                        {prof.services?.map((sv) => <div key={sv.name} className="border-b border-black/10 py-3"><div className="flex justify-between gap-3 text-[15px] font-bold"><span className="truncate">{sv.name}</span><span className="tabular-nums text-gray-600">{sv.pct}%</span></div><div className="mt-2 h-1.5 rounded-full bg-black/[.07]"><div data-fx="bar" className="h-1.5 rounded-full" style={{ width: `${sv.pct}%`, background: acc }} /></div></div>)}
                        {areas.length > 0 && (<><p className="mt-5 text-[14px] font-bold text-gray-600">Areas served</p><ul className="mt-2 flex flex-wrap gap-1.5">{areas.map((a) => <li key={a} className="rounded-full bg-white px-3 py-1 text-[13px] font-semibold ring-1 ring-black/10">{a}</li>)}</ul></>)}
                        {langs.length > 0 && (<><p className="mt-5 text-[14px] font-bold text-gray-600">Languages</p><ul className="mt-2 flex flex-wrap gap-1.5">{langs.map((a) => <li key={a} className="rounded-full bg-white px-3 py-1 text-[13px] font-semibold ring-1 ring-black/10">{a}</li>)}</ul></>)}
                      </div>
                    ) : null}
                  </div>
                  <p className="mt-6 text-[13px] text-gray-500">✓ Verified Pro: these details come from the owner.</p>
                </>
              ) : null}
            </div>
          </section>
        )}

        {/* 4. the people, and the business's story */}
        {((pro && (prof.owner || prof.team?.length)) || timeline.length >= 2 || news.length > 0) && (
          <section className={`${band} bg-white`} aria-labelledby="h-owner">
            <div className={wrap}>
              {pro && (prof.owner || prof.team?.length) ? (
                <div>
                  <Head k="The people" id="h-owner">{prof.owner ? "Meet the Owner & Team" : "Our Team"}</Head>
                  <div className={`grid gap-12 ${prof.owner && prof.team?.length ? "lg:grid-cols-[minmax(0,6fr)_minmax(0,6fr)]" : ""}`}>
                    {prof.owner && (
                      <figure className="grid gap-6 sm:grid-cols-[180px_1fr]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {prof.owner.photo || logo ? <img src={prof.owner.photo || logo!} alt={prof.owner.name} className={`aspect-[4/5] w-full max-w-[220px] rounded-xl shadow-lg ${prof.owner.photo ? "object-cover" : "bg-white object-contain p-3 ring-1 ring-black/10"}`} loading="lazy" /> : <span className="grid aspect-[4/5] w-full max-w-[220px] place-items-center rounded-xl text-[56px] font-black text-white" style={{ background: ink }}>{prof.owner.name.slice(0, 1)}</span>}
                        <div>
                          {prof.owner.quote && <blockquote className="pf-display text-[24px] font-black italic leading-snug md:text-[28px]" style={{ color: ink }}><span className="mr-1 text-[44px] leading-none" style={{ color: acc }}>“</span>{prof.owner.quote}”</blockquote>}
                          <figcaption className={prof.owner.quote ? "mt-5" : ""}><p className="text-[18px] font-black">{prof.owner.name}</p>{prof.owner.role && <p className="text-[14.5px] text-gray-600">{prof.owner.role}</p>}</figcaption>
                          {interview && <a href={`/${interview.slug}`} className="mt-4 inline-block text-[15px] font-bold underline underline-offset-4" style={{ color: acc }}>Read the interview in {site.name}</a>}
                        </div>
                      </figure>
                    )}
                    {prof.team?.length ? (
                      <ul className="grid grid-cols-2 content-start gap-x-6 gap-y-8 sm:grid-cols-3">{prof.team.map((t) => (
                        <li key={t.name} className="group text-center">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          {t.photo ? <img src={t.photo} alt={t.name} className="mx-auto h-24 w-24 rounded-full object-cover shadow-md" loading="lazy" /> : <span className="mx-auto grid h-24 w-24 place-items-center rounded-full text-[26px] font-black text-white shadow-md" style={{ background: acc }}>{t.name.slice(0, 1)}</span>}
                          <p className="mt-3 text-[15.5px] font-black leading-tight">{t.name}</p>
                          {t.role && <p className="text-[13px] leading-tight text-gray-600">{t.role}</p>}
                          {t.years ? <p className="mt-0.5 text-[12.5px] text-gray-500">{t.years} year{t.years === 1 ? "" : "s"} with the team</p> : null}
                        </li>
                      ))}</ul>
                    ) : null}
                  </div>
                </div>
              ) : null}
              {(timeline.length >= 2 || news.length > 0) && (
                <div className={pro && (prof.owner || prof.team?.length) ? "mt-14 border-t border-black/10 pt-10" : ""}>
                  {timeline.length >= 2 && (
                    <>
                      <h2 id="h-timeline" className="pf-display text-[26px] font-black" style={{ color: ink }}>Our Timeline</h2>
                      <ol className="relative mt-6 grid gap-6 md:grid-flow-col md:auto-cols-fr md:gap-8">
                        <span aria-hidden className="absolute left-[7px] top-2 hidden h-[2px] w-full md:left-0 md:top-[7px] md:block" style={{ background: `${acc}40` }} />
                        {timeline.map((t, i) => (
                          <li key={i} className="relative pl-7 md:pl-0 md:pt-8">
                            <span className="absolute left-0 top-1 h-4 w-4 rounded-full border-4 bg-white md:top-0" style={{ borderColor: acc }} />
                            <p className="text-[13px] font-bold tabular-nums" style={{ color: acc }}>{t.when.getUTCMonth() === 0 && t.when.getUTCDate() === 1 && t.text.startsWith("Founded") ? t.when.getUTCFullYear() : t.when.toLocaleDateString("en-US", { month: "short", year: "numeric" })}</p>
                            <p className="mt-1 text-[15.5px] font-bold leading-snug">{t.href ? <a href={t.href} className="hover:underline">{t.text}</a> : t.text}</p>
                          </li>
                        ))}
                      </ol>
                    </>
                  )}
                  {news.length > 0 && (
                    <div className={timeline.length >= 2 ? "mt-10" : ""}>
                      <h2 id="h-news" className="pf-display text-[26px] font-black" style={{ color: ink }}>In the News</h2>
                      <ul className="mt-5 grid gap-4 md:grid-cols-2">
                        {news.map((n) => <li key={n.slug} className="border-l-4 bg-[#f6f5f1] p-4" style={{ borderColor: acc }}><a href={`/${n.category}/${n.slug}`} className="pf-display text-[18px] font-black leading-snug hover:underline">{n.title}</a><span className="mt-1 block text-[12.5px] text-gray-500">{new Date(n.published_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} · {site.name}</span></li>)}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        )}

        {/* 5. Readers' Choice */}
        {rcOpen && (
          <section className="biz-band relative overflow-hidden text-white" style={{ background: acc }} data-spot>
            <div className={`${wrap} relative flex flex-col items-start gap-6 md:flex-row md:items-center md:justify-between`}>
              <div>
                <p className="pf-display text-[30px] font-black leading-[1.08] md:text-[40px]">Vote for {b.name.length > 30 ? "this business" : b.name}</p>
                <p className="mt-2 text-[16px] text-white/90">Readers&apos; Choice {RC_YEAR}: best {(cat?.name || "businesses").toLowerCase()} in {b.city}. Voting closes {rcDate(RC_CLOSES)}.</p>
              </div>
              <a href={voteLink(site.domain, b)} data-track="vote" className="biz-btn shrink-0 rounded-full bg-white px-8 py-4 text-[16px] font-black shadow-lg" style={{ color: acc }}><Ic n="trophy" size={18} className="mr-2 -translate-y-px" />Cast your vote</a>
              {plaque && <a href={`/directory/plaque/${b.slug}`} data-track="plaque" className="text-[14px] font-bold text-white/90 underline underline-offset-4 hover:text-white md:max-w-[200px]">🏆 Owner? Get your {TIER_LABEL[plaque]} award plaque ›</a>}
            </div>
          </section>
        )}

        {/* 6. reviews, and what a happy customer can do */}
        <section className={`${band} bg-white`} id="reviews" aria-labelledby="h-reviews">
          <div className={wrap}>
            <div className="grid gap-12 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
              <div>
                <Head k="What readers say" id="h-reviews">Reviews of {b.name}</Head>
                {reviews.length > 0 && (() => {
                  const avg = (k: "q_quality" | "q_time" | "q_value") => { const v = reviews.map((r) => r[k]).filter((n): n is number => !!n); return v.length ? v.reduce((a, n) => a + n, 0) / v.length : null; };
                  const rec = reviews.filter((r) => r.recommend !== null), recPct = rec.length ? Math.round((rec.filter((r) => r.recommend).length / rec.length) * 100) : null;
                  const dist = [5, 4, 3, 2, 1].map((n) => [n, reviews.filter((r) => r.rating === n).length] as const);
                  const subs = ([["Quality", avg("q_quality")], ["On time", avg("q_time")], ["Value", avg("q_value")]] as const).filter(([, v]) => v !== null);
                  return (
                    <div className="grid gap-8 border-y border-black/10 py-6 sm:grid-cols-[150px_1fr_1fr]">
                      <div><p className="pf-display text-[60px] font-black leading-none" style={{ color: ink }}>{(rating || 0).toFixed(1)}</p><p className="mt-1 text-amber-500">{"★".repeat(Math.round(rating || 0))}<span className="text-gray-300">{"★".repeat(5 - Math.round(rating || 0))}</span></p><p className="text-[13px] text-gray-500">{b.rating_count} verified review{b.rating_count === 1 ? "" : "s"}</p></div>
                      <div className="space-y-1.5">{dist.map(([n, c]) => <div key={n} className="flex items-center gap-2 text-[13px]"><span className="w-7">{n} ★</span><span className="h-1.5 flex-1 rounded-full bg-black/[.07]"><span data-fx="bar" className="block h-1.5 rounded-full" style={{ width: `${reviews.length ? (c / reviews.length) * 100 : 0}%`, background: acc }} /></span><span className="w-6 text-right text-gray-500">{c}</span></div>)}</div>
                      <div className="space-y-1.5 text-[13.5px]">
                        {subs.map(([k, v]) => <div key={k} className="flex items-center gap-2"><span className="w-20 font-semibold">{k}</span><span className="h-1.5 flex-1 rounded-full bg-black/[.07]"><span className="block h-1.5 rounded-full" style={{ width: `${(Number(v) / 5) * 100}%`, background: ink }} /></span><span className="w-8 text-right">{Number(v).toFixed(1)}</span></div>)}
                        {recPct !== null && <p className="pt-1 font-bold">{recPct}% would recommend</p>}
                        {!subs.length && recPct === null && <p className="text-gray-500">Detailed ratings appear as readers add them.</p>}
                      </div>
                    </div>
                  );
                })()}
                {reviews.length ? (
                  <ul className="divide-y divide-black/10">
                    {reviews.map((r) => (
                      <li key={r.id} className="py-6">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><span className="text-amber-500">{"★".repeat(r.rating)}<span className="text-gray-300">{"★".repeat(5 - r.rating)}</span></span><span className="text-[14px] font-bold">{r.name}</span><span className="text-[13px] text-gray-500">{new Date(r.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} · Verified email</span></div>
                        {(r.service || r.recommend !== null) && <p className="mt-2 flex flex-wrap gap-2 text-[12.5px]">{r.service && <span className="rounded bg-gray-100 px-2 py-0.5 font-semibold">Service: {r.service}</span>}{r.recommend !== null && <span className={`rounded px-2 py-0.5 font-semibold ${r.recommend ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>{r.recommend ? "Recommends" : "Doesn't recommend"}</span>}</p>}
                        <p className="mt-2 text-[16.5px] leading-relaxed text-gray-800">{r.body}</p>
                        {r.owner_reply && <p className="mt-3 border-l-2 pl-4 text-[14.5px] text-gray-700" style={{ borderColor: acc }}><b>Owner&apos;s reply:</b> {r.owner_reply}</p>}
                        <form action="/api/directory/review-report" method="post" className="mt-2"><input type="hidden" name="id" value={r.id} /><input type="hidden" name="back" value={`/directory/listing/${b.slug}`} /><button className="text-[12px] text-gray-400 underline hover:text-gray-700">Report this review</button></form>
                      </li>
                    ))}
                  </ul>
                ) : <p className="pf-display text-[22px] italic text-gray-500">No reviews yet. Yours could be the first.</p>}
                <div className="mt-6"><WriteReview acc={acc}><ReviewForm slug={b.slug} name={b.name} acc={acc} /></WriteReview></div>
              </div>
              {/* customers who like the place pass it on: the cheapest new customers there are */}
              <div className="self-start lg:sticky lg:top-24"><DirBannerView site={site.slug} city={b.city_slug} excludeId={b.id} excludeCategory={b.category} acc={acc} variant="side" className="mb-5" />
              <aside className="rounded-2xl p-6 text-white shadow-lg" style={{ background: ink }} aria-label="Help this business">
                <p className="pf-display text-[26px] font-black leading-tight">Been here? Help {b.name.length > 26 ? "them" : b.name} grow</p>
                <p className="mt-2 text-[14.5px] text-white/80">{rcOpen ? "A vote, a review or a share takes a minute and brings them new customers." : "A review or a share takes a minute and brings them new customers."}</p>
                <div className="mt-5 grid gap-2.5 text-[14.5px] font-black">
                  {rcOpen && <a data-track="vote" href={voteLink(site.domain, b)} className="biz-btn rounded-xl py-3 text-center text-white" style={{ background: acc }}><Ic n="trophy" size={16} className="mr-1.5 -translate-y-px" />Vote in Readers&apos; Choice</a>}
                  <a href="#review" className="biz-btn rounded-xl bg-white py-3 text-center" style={{ color: ink }}>★ Write a review</a>
                </div>
                <p className="mt-5 text-[14px] font-bold text-white/70">Or share it with a friend</p>
                <div className="mt-2 grid grid-cols-3 gap-2 text-[13px] font-bold">
                  <a data-track="share_facebook" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`} target="_blank" rel="noopener nofollow" className="biz-btn rounded-lg bg-[#1877f2] py-2.5 text-center text-white">Facebook</a>
                  <a data-track="share_sms" href={`sms:?&body=${encodeURIComponent(shareText)}`} className="biz-btn rounded-lg bg-white/10 py-2.5 text-center ring-1 ring-white/25 hover:bg-white/20">Text</a>
                  <a data-track="share_email" href={`mailto:?subject=${encodeURIComponent(b.name)}&body=${encodeURIComponent(shareText)}`} className="biz-btn rounded-lg bg-white/10 py-2.5 text-center ring-1 ring-white/25 hover:bg-white/20">Email</a>
                </div>
              </aside></div>
            </div>
          </div>
        </section>

        {events.length > 0 && (
          <section className={`${band} bg-white`} id="events" aria-labelledby="h-events">
            <div className={wrap}>
              <Head k="Coming up" id="h-events">Events at {b.name}</Head>
              <div className="mt-6 grid gap-4 md:grid-cols-2">
                {events.map((e) => { const d = new Date(e.starts_on + "T12:00:00Z"); return (
                  <div key={e.id} className="flex gap-4 rounded-2xl bg-[#faf9f6] p-4 ring-1 ring-black/5">
                    <div className="grid w-16 shrink-0 place-items-center rounded-xl py-2 text-white" style={{ background: acc }}><span className="text-[12px] font-black uppercase">{d.toLocaleString("en-US", { month: "short", timeZone: "UTC" })}</span><span className="text-[26px] font-black leading-none">{d.getUTCDate()}</span></div>
                    <div><p className="text-[17px] font-black">{e.title}</p>{e.time_text && <p className="text-[14px] text-gray-600">{e.time_text}</p>}{e.description && <p className="mt-1 text-[15px] text-gray-700">{e.description}</p>}</div>
                  </div>); })}
              </div>
            </div>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(events.map((e) => eventLd(e, site.domain, site.state))) }} />
          </section>
        )}

        {/* 6a. photos from customers (approved only); a slim strip while there are none */}
        {cphotos.length > 0 ? (
          <section className={`${band} bg-white`} id="customer-photos" aria-labelledby="h-cphotos">
            <div className={wrap}>
              <Head k="From customers" id="h-cphotos">Photos of {b.name}</Head>
              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {cphotos.map((p) => (
                  <figure key={p.id} className="overflow-hidden rounded-2xl bg-gray-100 ring-1 ring-black/5">
                    <img src={p.url} alt={p.caption || `Photo of ${b.name}`} loading="lazy" className="aspect-square w-full object-cover" />
                    <figcaption className="px-3 py-2 text-[13px] text-gray-600">{p.caption ? `${p.caption} · ` : ""}by {p.author}</figcaption>
                  </figure>
                ))}
              </div>
              <div className="mt-5"><CustomerPhotoUpload businessId={b.id} name={b.name} acc={acc} /></div>
            </div>
          </section>
        ) : (
          <section className="biz-band border-t border-black/[.07] bg-white" id="customer-photos">
            <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-4 py-7 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-[22px]" style={{ background: `${acc}14` }}>📷</span>
                <div><p className="text-[17px] font-black">Been to {b.name}?</p><p className="text-[14.5px] text-gray-600">Share a photo; it appears here once the business approves it.</p></div>
              </div>
              <CustomerPhotoUpload businessId={b.id} name={b.name} acc={acc} />
            </div>
          </section>
        )}

        {/* 6b. public questions and answers (shown only once the owner answers) */}
        <section className={`${band} bg-[#faf9f6]`} id="questions" aria-labelledby="h-qa">
          <div className={wrap}>
            <div className="grid gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
              <div>
                <Head k="Questions & answers" id="h-qa">Ask {b.name}</Head>
                {qa.length ? (
                  <dl className="mt-6 divide-y divide-black/10 rounded-2xl bg-white px-5 shadow-sm ring-1 ring-black/5">
                    {qa.map((x) => (
                      <div key={x.id} className="py-4">
                        <dt className="text-[16px] font-bold">Q: {x.question} <span className="text-[13px] font-normal text-gray-500">· asked by {x.asker}</span></dt>
                        <dd className="mt-1.5 text-[15.5px] text-gray-800"><b style={{ color: acc }}>Owner:</b> {x.answer}</dd>
                      </div>
                    ))}
                  </dl>
                ) : <p className="mt-4 text-[15.5px] text-gray-600">No questions yet. Ask about hours, prices, payment or anything else; the owner&apos;s answer is published here.</p>}
              </div>
              <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
                <p className="mb-3 text-[16px] font-black">Have a question?</p>
                <AskQuestion businessId={b.id} name={b.name} acc={acc} hasOwner={!!(b as unknown as { owner_email?: string | null }).owner_email} />
              </div>
            </div>
          </div>
          {qa.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: qa.map((x) => ({ "@type": "Question", name: x.question, acceptedAnswer: { "@type": "Answer", text: x.answer } })) }) }} />}
        </section>

        {/* 7. ask AI · message */}
        <section className={`${band} bg-[#f6f5f1]`} aria-label="Ask a question">
          <div className={wrap}>
            <div className={`grid items-stretch gap-6 ${canMessage ? "lg:grid-cols-2" : ""} [&>section]:mt-0`}>
              <AskBiz slug={b.slug} name={b.name} acc={acc} hasHours={!!b.hours} hasReviews={b.rating_count > 0} canMessage={canMessage} />
              {canMessage && (
                <section className="flex scroll-mt-24 flex-col" id="message" aria-labelledby="h-message">
                  <h2 id="h-message" className="pf-display text-[24px] font-black leading-tight" style={{ color: ink }}>Message / Request a Quote</h2>
                  <p className="mb-4 mt-1 text-[14.5px] text-gray-600">Ask a question or request a quote. Your message goes straight to the owner; it&apos;s free.</p>
                  <SiteContact slug={b.slug} acc={acc} enabled endpoint="/api/directory/message" />
                </section>
              )}
            </div>
          </div>
        </section>

        {/* 8. questions */}
        <section className={`${band} bg-white`} aria-labelledby="h-faq">
          <div className={`${wrap} grid gap-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-14`}>
            <div>
              <h2 id="h-faq" className={`${h2} !mt-0`} style={{ color: ink }}>Questions about {b.name}</h2>
              <p className="mt-3 text-[15px] text-gray-600">Answered from the listing. Something else? <a href="#ask" className="font-bold underline underline-offset-4">Ask AI</a>{canMessage ? <> or <a href="#message" className="font-bold underline underline-offset-4">message the owner</a></> : null}.</p>
            </div>
            <div className="border-t-2" style={{ borderColor: ink }}>
              {faqs.map(([q, a]) => (
                <details key={q} className="biz-faq group border-b border-black/10">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-[17px] font-bold">
                    <span>{q}</span>
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full transition-colors duration-300 group-open:text-white" style={{ ["--c" as string]: acc, color: acc, boxShadow: `inset 0 0 0 1.5px ${acc}` }}>
                      <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="transition-transform duration-300 group-open:rotate-180"><path d="m6 9 6 6 6-6" /></svg>
                    </span>
                  </summary>
                  <p className="biz-faq-body pb-5 pr-12 text-[15.5px] leading-relaxed text-gray-700">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* 9. owners · email alerts */}
        <section className="biz-band relative overflow-hidden text-white" style={{ background: ink }} aria-labelledby="h-owners">
          <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(700px 360px at 100% 100%, ${acc}44, transparent 60%)` }} />
          <div className={`${wrap} relative grid gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]`}>
            <div>
                            {!b.claimed && views30 >= 3 && <p className="mt-3 inline-block rounded-lg bg-white/10 px-3 py-2 text-[14px] font-bold ring-1 ring-white/20">{views30} people viewed this business on {site.name} in the last 30 days.</p>}
              <h2 id="h-owners" className="pf-display text-[30px] font-black leading-[1.08] md:text-[38px]">{b.claimed ? "Is this your business?" : "Is this your business? Claim it free."}</h2>
              <p className="mt-3 max-w-[580px] text-[16px] text-white/85">{b.claimed ? (pro ? "Update your details, photos and services, or stay at the top of your town's list with Business Spotlight." : "Get Verified Pro ($9/month): a ✓ Verified mark, your team and services, a Book online button and ready-written review replies.") : "Claim it and your page opens to Google and AI assistants like ChatGPT, with your details, photos, logo and replies to reviews. Free, in two minutes."}</p>
              <div className="mt-6 flex flex-wrap gap-2.5">
                <a href={b.claimed ? (pro ? `/directory/join?b=${b.slug}` : "/directory/owner") : `/directory/join?b=${b.slug}`} className="biz-btn rounded-full px-6 py-3 text-[15px] font-black shadow-lg" style={{ background: acc }}>{b.claimed ? (pro ? "Update or upgrade" : "Get Verified Pro") : "Claim your business"}</a>
                <a href={`/directory/deal?b=${b.slug}`} className="biz-btn rounded-full bg-white/10 px-5 py-3 text-[14.5px] font-bold ring-1 ring-white/25 hover:bg-white/15">Post a deal ($19)</a>
                <a href={`/api/directory/qr?b=${b.slug}&format=sign`} target="_blank" rel="noopener" className="biz-btn rounded-full bg-white/10 px-5 py-3 text-[14.5px] font-bold ring-1 ring-white/25 hover:bg-white/15">Free “Review us” QR sign</a>
              </div>
              <p className="mt-6 max-w-[620px] border-l-2 pl-4 text-[14.5px] text-white/85" style={{ borderColor: acc }}><b className="text-white">Tip:</b> ask every customer to {rcOpen ? "vote, review and share" : "review and share"} this page. Put the free QR sign on your counter, or text them the link: <span className="break-all font-bold text-white">{url.replace(/^https:\/\//, "")}</span></p>
              {b.claimed && <a href="/directory/owner" className="mt-5 block text-[14.5px] font-bold underline underline-offset-4">Owner? Open your dashboard: views, calls, Google &amp; ChatGPT</a>}
              <p className="mt-4 text-[13px] text-white/70">Something wrong? <a href={`/contact?subject=${encodeURIComponent(`Directory correction: ${b.name}`)}`} className="underline">Report a change</a></p>
              <div className="mt-1 text-[13px] text-white/70"><RemoveRequest slug={b.slug} name={b.name} /></div>
              {spot && (
                <div className="mt-6 rounded-xl bg-white p-4 text-gray-900">
                  <p className="text-[14px] font-black">Badge for your website</p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/directory/badge?b=${b.slug}`} alt={`Featured on ${site.name}`} width={264} height={90} className="mt-2" />
                  <textarea readOnly value={badge} className="mt-2 h-20 w-full rounded border p-2 font-mono text-[11px]" aria-label="Badge code" />
                </div>
              )}
            </div>
            <div className="self-start text-gray-900 lg:mt-8"><FollowBox slug={b.slug} name={b.name} acc={acc} /></div>
          </div>
        </section>

        {/* 10. more in town, nearby */}
        {(others.length > 0 || near.length > 0) && (
          <section className={`${band} bg-[#f6f5f1]`} aria-labelledby="h-more">
            <div className={wrap}>
              {others.length > 0 && (
                <div>
                  <div className="mb-8 flex flex-wrap items-end justify-between gap-4 md:mb-10">
                    <div><h2 id="h-more" className={`${h2} !mt-0`} style={{ color: ink }}>More {cat?.name.toLowerCase()} in {b.city}</h2></div>
                    <a href={`/directory/${b.city_slug}/${b.category}`} className="font-bold underline underline-offset-4" style={{ color: acc }}>All {cat?.name.toLowerCase()} in {b.city}</a>
                  </div>
                  <div className="grid gap-5 md:grid-cols-2">{others.map((x) => <BizCard key={x.id} b={x} acc={acc} />)}</div>
                </div>
              )}
              {near.length > 0 && (
                <div className={others.length > 0 ? "mt-12" : ""}>
                  <h2 id="h-near" className="pf-display text-[22px] font-black" style={{ color: ink }}>Nearby</h2>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {near.map((x) => <li key={x.id}><a href={bizHref(x)} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[14px] shadow-sm ring-1 ring-black/5 transition hover:ring-black/25"><b>{x.name}</b><span className="text-gray-500">{catBySlug(x.category)?.icon} {x.miles < 0.1 ? "next door" : `${x.miles.toFixed(1)} mi`}</span></a></li>)}
                  </ul>
                </div>
              )}
              {b.source.startsWith("osm") && <div className="mt-8"><OsmCredit /></div>}
            </div>
          </section>
        )}
        {b.source.startsWith("osm") && !(others.length > 0 || near.length > 0) && <div className="mx-auto max-w-[1200px] px-4 py-6"><OsmCredit /></div>}
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 gap-2 border-t border-gray-200 bg-white p-2 shadow-[0_-6px_20px_rgba(0,0,0,.12)] lg:hidden" aria-label="Quick actions">
        {tel ? <a data-track="call" href={tel} className="rounded-xl py-3 text-center text-[14.5px] font-black text-white" style={{ background: acc }}><Ic n="phone" size={16} className="mr-1.5" />Call</a> : <a href="#review" className="rounded-xl border border-gray-300 py-3 text-center text-[14.5px] font-bold">Review</a>}
        <a href={canMessage ? "#message" : "#review"} className="rounded-xl border border-gray-300 py-3 text-center text-[14.5px] font-bold">{canMessage ? "Message" : "Review"}</a>
        {b.address ? <a data-track="directions" href={mapUrl} target="_blank" rel="noopener nofollow" className="rounded-xl border border-gray-300 py-3 text-center text-[14.5px] font-bold"><Ic n="pin" size={16} className="mr-1.5" />Directions</a> : <a href="#ask" className="rounded-xl border border-gray-300 py-3 text-center text-[14.5px] font-bold">Ask AI</a>}
      </nav>
      <style dangerouslySetInnerHTML={{ __html: `
.biz-btn{transition:transform .2s ease,box-shadow .2s ease,background-color .2s ease}.biz-btn:hover{transform:translateY(-2px);box-shadow:0 12px 26px -12px rgba(0,0,0,.55)}
.biz-pulse{box-shadow:0 0 0 0 rgba(52,211,153,.7);animation:bizPulse 2s infinite}@keyframes bizPulse{70%{box-shadow:0 0 0 9px rgba(52,211,153,0)}100%{box-shadow:0 0 0 0 rgba(52,211,153,0)}}
.biz-faq summary::-webkit-details-marker{display:none}.biz-faq[open] summary>span:last-child{background:var(--c)}
.biz-faq[open] .biz-faq-body,.biz-reveal{animation:bizIn .3s ease-out}@keyframes bizIn{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}
#ask,#message,#review,#reviews{scroll-margin-top:96px}
main p,main blockquote,main li{text-wrap:pretty}main input::placeholder,main textarea::placeholder{color:#6b7280;opacity:1}
@media (prefers-reduced-motion:reduce){.biz-btn,.biz-btn:hover{transform:none;transition:none}.biz-pulse,.biz-faq[open] .biz-faq-body,.biz-reveal{animation:none}}` }} />
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
