import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { siteFromHeaders, slugOf } from "@/lib/topic-page";
import { citiesOf } from "@/lib/local-data";
import { PRODUCTS } from "@/lib/paid";
import { SpecialPage } from "@/lib/special-page";
import PaidForm from "@/components/PaidForm";
import { industryBySlug, PRESS_INDUSTRIES, LAW_FIRMS_INDUSTRY, dirCategoriesFor, FIELD_AREAS, DIR_TOWN_MIN, FIELD_TOWN_LISTED, type Industry } from "@/config/press-industries";
import { clip } from "@/lib/seo-text";
import { serviceTownsOf } from "@/config/service-towns";
import { siteStories } from "@/lib/related-stories";
import { categoryCounts } from "@/lib/directory";
import pool from "@/lib/db";
import { DIR_CATEGORIES } from "@/lib/directory-categories";

/**
 * /press-release/{industry}: the $49 release for one field of work, one page
 * per state. The first paragraph answers the question directly (price, time,
 * what you get) because that is what search engines and AI assistants quote.
 */
const price = () => `$${(PRODUCTS.press_release.cents / 100).toFixed(0)}`;
/** "Medical and dental practices" → "Medical and Dental Practices" (page titles). */
const titled = (t: string) => t.replace(/\b(?!(?:and|or|of|the|for)\b)[a-z]/g, (c) => c.toUpperCase());

export function industryMeta(slug: string): Metadata {
  const site = siteFromHeaders();
  const ind = industryBySlug(slug);
  if (!ind) return { robots: { index: false } };
  return {
    title: `Press Release Distribution for ${titled(ind.name)} in ${site.state} (${price()})`,
    description: clip(`Press releases and advertorials for ${site.state} ${ind.who}: ${price()} on ${site.name}, permanent, with your link, live within one business day.`),
    alternates: { canonical: `https://${site.domain}/press-release/${slug}` },
  };
}

export function IndustryPressPage({ slug }: { slug: string }) {
  const site = siteFromHeaders();
  const ind = industryBySlug(slug);
  if (!ind) notFound();
  const p = price();
  const cities = citiesOf(site.state).map(([n]) => n).slice(0, 8);
  const others = PRESS_INDUSTRIES.filter((x) => x.slug !== slug);
  return (
    <SpecialPage
      site={site}
      path={`/press-release/${slug}`}
      h1={`Press release distribution for ${ind.name.toLowerCase()} in ${site.state}`}
      answer={`${site.state} ${ind.who} publish their news on ${site.name} for ${p}, one-time. The release goes live within one business day, exactly as written after a review, labelled "Press release", and stays online permanently with a link to your website. Free AI help writes it from your facts and checks it before you pay. All 49 state news sites at once: $149.`}
      storiesTitle={`Recent ${site.state} news on ${site.name}`}
      storiesPattern={ind.storiesPattern}
      source={`${site.name} · press releases`}
      offer={{ name: `Press release for ${ind.who} in ${site.state}`, cents: PRODUCTS.press_release.cents, audience: ind.who }}
      faqs={[
        [`How much does a press release cost for ${ind.who} in ${site.state}?`, `${p} on ${site.name}, one-time, no subscription. Publishing on all 49 state news sites of the network costs $149.`],
        [`How fast is it published?`, `Within one business day after payment, usually the same day. You get the link by email, then a delivery report.`],
        ...ind.faqs,
        advertorialFaq(slug, ind.who, site.state, site.name),
        [`Where can I publish a press release in ${site.state}?`, `On ${site.name} at ${site.domain}/press-release/${slug}: fill in the form, pay ${p} by card, and it goes live within one business day.`],
      ]}
    >
      <section>
        <h2 className="text-[24px] font-black">What {ind.who} publish</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {ind.topics.map(([i, t, d]) => (
            <div key={t} className="rounded-2xl bg-white p-4 ring-1 ring-black/10">
              <p className="text-[17px] font-bold"><span aria-hidden>{i} </span>{t}</p>
              <p className="mt-1 text-[15px] text-gray-700">{d}</p>
            </div>
          ))}
        </div>
        {ind.rule && <p className="mt-4 rounded-xl bg-amber-50 p-4 text-[15px] ring-1 ring-amber-200"><b>Good to know:</b> {ind.rule}</p>}

        <ul className="mt-6 space-y-1.5 text-[16px]">
          <li>✅ Published permanently on {site.name}, the {site.state} news site</li>
          <li>✅ A link to your website, your logo or photo</li>
          <li>✅ Free AI writing and a check of the text before you pay</li>
          <li>✅ A Certificate of Publication for your records</li>
          <li>✅ Live within one business day; delivery report by email</li>
        </ul>

        <FieldAreas slug={slug} place={site.state} />
        <h2 className="mt-8 text-[24px] font-black">Publish your news</h2>
        <p className="mt-2 text-[16.5px] text-gray-700">No text yet? Click “Write it for me” and give the facts: who, what, when, where. Then “Check my text” looks for typos and missing details. You can change everything before paying.</p>
        <div className="mt-6"><PaidForm product="press_release" price={p} siteName={site.name} accent={site.accent || "#b91c1c"} /></div>

        <a href="/all-50-states" className="mt-6 flex flex-col gap-1 border-2 border-gray-900 bg-white p-5 hover:bg-gray-50 sm:flex-row sm:items-center sm:justify-between">
          <span><b className="block text-[17px]">Locations in several states? Publish on all 49 state papers.</b><span className="text-[14.5px] text-gray-700">One release on every paper of the network, live within 24 hours.</span></span>
          <span className="mt-2 shrink-0 bg-gray-900 px-4 py-2.5 text-[14px] font-black text-white sm:mt-0">All 49 states: $149 ›</span>
        </a>
        <nav aria-label="Other fields" className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
          <b>Press releases for:</b>
          <a href="/press-release/law-firms" className="hover:underline">Law firms</a>
          {others.map((x) => <a key={x.slug} href={`/press-release/${x.slug}`} className="hover:underline">{x.name}</a>)}
        </nav>
        {cities.length > 0 && (
          <nav aria-label="Towns" className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
            <b>By town:</b>
            {cities.map((n) => <a key={n} href={`/press-release/${slug}/${slugOf(n)}`} className="hover:underline">{n}</a>)}
          </nav>
        )}
      </section>
    </SpecialPage>
  );
}

/** Links to every field, for the town pages and the main press release page. */
export function IndustryLinks() {
  return (
    <nav aria-label="Press releases by field" className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
      <b>Press releases by field:</b>
      <a href="/press-release/law-firms" className="hover:underline">Law firms</a>
      {PRESS_INDUSTRIES.map((x) => <a key={x.slug} href={`/press-release/${x.slug}`} className="hover:underline">{x.name}</a>)}
    </nav>
  );
}

/* ---------- /press-release/{field}/{town}: one field of work in one town ---------- */

/** "Advertorial" is what many buyers call a sponsored article: same price, its own page. */
export const advertorialFaq = (slug: string, who: string, place: string, paper: string): [string, string] => [
  `Can ${who} in ${place} publish an advertorial instead?`,
  `Yes. An advertorial (sponsored article) on ${paper} costs $${(PRODUCTS.sponsored.cents / 100).toFixed(0)}, with up to 3 photos and a link, labelled "Sponsored" and permanent. A press release announces news; an advertorial presents your services. Order it on the /sponsored-posts/${slug} page.`,
];

/** News ideas for each specialty of the field. */
export function FieldAreas({ slug, place }: { slug: string; place: string }) {
  const areas = FIELD_AREAS[slug];
  if (!areas) return null;
  return (
    <div className="mt-8">
      <h2 className="text-[22px] font-black">News ideas by specialty in {place}</h2>
      <ul className="mt-3 space-y-1.5 text-[16px]">{areas.map(([who, what]) => <li key={who}><b>{who}:</b> {what}.</li>)}</ul>
      <p className="mt-3 text-[15px]">Want to present your services rather than announce news? <a href={`/sponsored-posts/${slug}`} className="font-semibold underline">Publish an advertorial</a>.</p>
    </div>
  );
}

const escRe = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const fieldOf = (slug: string): Industry | null => (slug === "law-firms" ? LAW_FIRMS_INDUSTRY : industryBySlug(slug));

async function dirTownName(siteSlug: string, townSlug: string): Promise<string | null> {
  const { rows } = await pool.query<{ city: string }>(
    `SELECT mode() WITHIN GROUP (ORDER BY city) AS city FROM businesses WHERE site_slug = $1 AND city_slug = $2 AND status = 'active' HAVING COUNT(*) >= $3`,
    [siteSlug, townSlug, DIR_TOWN_MIN]).catch(() => ({ rows: [] as { city: string }[] }));
  return rows[0]?.city || null;
}

/** Up to 10 businesses of the field in the town, from the guide: what makes each town page its own. */
async function fieldBusinesses(siteSlug: string, townSlug: string, cats: string[]) {
  if (!cats.length) return [];
  const { rows } = await pool.query<{ name: string; slug: string; rating_sum: number; rating_count: number }>(
    `SELECT name, slug, rating_sum, rating_count FROM businesses WHERE site_slug = $1 AND city_slug = $2 AND category = ANY($3) AND status = 'active'
      ORDER BY (tier <> 'free') DESC, claimed DESC, rating_count DESC, name LIMIT 10`, [siteSlug, townSlug, cats]).catch(() => ({ rows: [] as { name: string; slug: string; rating_sum: number; rating_count: number }[] }));
  return rows;
}

/** The town, how many recent stories the paper has from it, and how many businesses of the field it lists there. */
async function fieldTown(slug: string, townSlug: string) {
  const site = siteFromHeaders();
  const ind = fieldOf(slug);
  const service = serviceTownsOf(site.state).find((n) => slugOf(n) === townSlug) || null;
  const town = service || (/^[a-z0-9-]{2,60}$/.test(townSlug) ? await dirTownName(site.slug, townSlug) : null);
  if (!ind || !town) return null;
  const [stories, counts] = await Promise.all([
    siteStories(site.slug, `\\m${escRe(town)}\\M`, 30, 10).catch(() => []),
    categoryCounts(site.slug, townSlug).catch(() => ({} as Record<string, number>)),
  ]);
  const cats = dirCategoriesFor(slug, DIR_CATEGORIES.map((c) => c.slug));
  const listed = cats.reduce((n, c) => n + (counts[c] || 0), 0);
  const businesses = await fieldBusinesses(site.slug, townSlug, cats);
  return { site, ind, town, stories: stories.length, listed, cats, businesses, service: !!service };
}

/**
 * Indexed only where the page has something of its own: 8+ businesses of the field listed in the
 * town, or 3+ recent stories from the town and 3+ such businesses. A field with no businesses
 * listed in the town has nothing of its own to show, so it stays out of search.
 */
export const fieldTownIndexable = (x: { stories: number; listed: number; cats: string[] }) =>
  x.listed >= FIELD_TOWN_LISTED || (x.stories >= 3 && x.listed >= 3);

export async function industryCityMeta(slug: string, townSlug: string): Promise<Metadata> {
  const x = await fieldTown(slug, townSlug);
  if (!x) return { robots: { index: false } };
  const { site, ind, town } = x;
  return {
    title: `Press Release Distribution for ${titled(ind.name)} in ${town}, ${site.stateAbbr} (${price()})`,
    description: clip(`Press releases and advertorials for ${ind.who} in ${town}: ${price()} on ${site.name}, permanent, with your link, live within one business day.`),
    alternates: { canonical: `https://${site.domain}/press-release/${slug}/${townSlug}` },
    robots: fieldTownIndexable(x) ? undefined : { index: false, follow: true },
  };
}

export async function IndustryCityPage({ slug, city }: { slug: string; city: string }) {
  const x = await fieldTown(slug, city);
  if (!x) notFound();
  const { site, ind, town, listed, cats, businesses, service } = x;
  const p = price();
  const dirLink = cats[0] ? `/directory/${city}/${cats[0]}` : `/directory/${city}`;
  const near = serviceTownsOf(site.state).filter((n) => n !== town).slice(0, 12);
  const others = [LAW_FIRMS_INDUSTRY, ...PRESS_INDUSTRIES].filter((i) => i.slug !== slug);
  return (
    <SpecialPage
      site={site}
      path={`/press-release/${slug}/${city}`}
      h1={`Press release distribution for ${ind.name.toLowerCase()} in ${town}, ${site.stateAbbr}`}
      answer={`${ind.who.charAt(0).toUpperCase() + ind.who.slice(1)} in ${town} publish their news on ${site.name}, the ${site.state} news site, for ${p}, one-time. The release goes live within one business day after a review, labelled "Press release", stays online permanently with a link to your website, and is announced to search engines.${listed > 0 ? ` ${listed} ${ind.name.toLowerCase()} in ${town} are listed in the ${site.state} Business Guide.` : ""}`}
      storiesTitle={`Recent ${town} news on ${site.name}`}
      storiesPattern={`\\m${escRe(town)}\\M`}
      source={`${site.name} · press releases`}
      offer={{ name: `Press release for ${ind.who} in ${town}, ${site.stateAbbr}`, cents: PRODUCTS.press_release.cents, audience: `${ind.who} in ${town}` }}
      faqs={[
        [`How much does a press release cost for ${ind.who} in ${town}?`, `${p} on ${site.name}, one-time. Packs of 3, 5 or 10 releases cost less per release, and one release on all 49 state news sites costs $149.`],
        [`How fast is it published?`, `Within one business day after payment, usually the same day. You get the link by email, a certificate of publication and a delivery report.`],
        [`Where can ${town} ${ind.who} publish local news?`, `On ${site.name} at ${site.domain}/press-release/${slug}/${city}: fill in the form, pay ${p} by card, and it goes live within one business day.`],
        ...ind.faqs,
        advertorialFaq(slug, ind.who, town, site.name),
      ]}
    >
      <section>
        <h2 className="text-[24px] font-black">What {ind.who} in {town} publish</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {ind.topics.map(([i, t, d]) => (
            <div key={t} className="rounded-2xl bg-white p-4 ring-1 ring-black/10">
              <p className="text-[17px] font-bold"><span aria-hidden>{i} </span>{t}</p>
              <p className="mt-1 text-[15px] text-gray-700">{d}</p>
            </div>
          ))}
        </div>
        {ind.rule && <p className="mt-4 rounded-xl bg-amber-50 p-4 text-[15px] ring-1 ring-amber-200"><b>Good to know:</b> {ind.rule}</p>}
        <ul className="mt-6 space-y-1.5 text-[16px]">
          <li>✅ Published permanently on {site.name}, read across {site.state}</li>
          <li>✅ A link to your website, your logo or photo</li>
          <li>✅ Free AI writing and a check of the text before you pay</li>
          <li>✅ Certificate of publication and delivery report</li>
          <li>✅ Live within one business day</li>
        </ul>
        {businesses.length > 0 && (
          <div className="mt-8">
            <h2 className="text-[22px] font-black">{ind.name} in {town}</h2>
            <p className="mt-1 text-[15px] text-gray-700">From the {site.state} Business Guide{listed > businesses.length ? `, ${businesses.length} of ${listed}` : ""}. Any of them can publish its news here.</p>
            <ul className="mt-3 grid gap-x-6 gap-y-1.5 text-[15.5px] sm:grid-cols-2">
              {businesses.map((b) => <li key={b.slug}><a href={`/directory/listing/${b.slug}`} className="underline">{b.name}</a>{b.rating_count ? <span className="text-gray-500"> · {(b.rating_sum / b.rating_count).toFixed(1)}★</span> : null}</li>)}
            </ul>
          </div>
        )}
        <FieldAreas slug={slug} place={town} />
        <h2 className="mt-8 text-[24px] font-black">Publish your {town} news</h2>
        <div className="mt-4"><PaidForm product="press_release" price={p} siteName={site.name} accent={site.accent || "#b91c1c"} /></div>
        <a href="/press-release#packs" className="mt-6 flex flex-col gap-1 border-2 border-gray-900 bg-white p-5 hover:bg-gray-50 sm:flex-row sm:items-center sm:justify-between">
          <span><b className="block text-[17px]">Publish often? Save with a pack.</b><span className="text-[14.5px] text-gray-700">3, 5 or 10 releases, used within 12 months, from about $30 each.</span></span>
          <span className="mt-2 shrink-0 bg-gray-900 px-4 py-2.5 text-[14px] font-black text-white sm:mt-0">See packs ›</span>
        </a>
        <p className="mt-6 text-[15px]">
          {listed > 0 && <><a href={dirLink} className="font-semibold underline">{listed} {ind.name.toLowerCase()} in {town}</a> in the {site.state} Business Guide · </>}
          {service && <><a href={`/press-release/${city}`} className="font-semibold underline">All press releases in {town}</a> · </>}<a href={`/press-release/${slug}`} className="font-semibold underline">{ind.name} across {site.state}</a>
        </p>
        <nav aria-label="Other towns" className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
          <b>{ind.name} in other {site.state} towns:</b>
          {near.map((n) => <a key={n} href={`/press-release/${slug}/${slugOf(n)}`} className="hover:underline">{n}</a>)}
        </nav>
        <nav aria-label="Other fields" className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
          <b>Other fields in {town}:</b>
          {others.map((i) => <a key={i.slug} href={`/press-release/${i.slug}/${city}`} className="hover:underline">{i.name}</a>)}
        </nav>
      </section>
    </SpecialPage>
  );
}

/** On a town's press-release page: every field in that town. */
export function TownFieldLinks({ city, town }: { city: string; town: string }) {
  return (
    <nav aria-label={`Press releases by field in ${town}`} className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
      <b>By field in {town}:</b>
      {[LAW_FIRMS_INDUSTRY, ...PRESS_INDUSTRIES].map((x) => <a key={x.slug} href={`/press-release/${x.slug}/${city}`} className="hover:underline">{x.name}</a>)}
    </nav>
  );
}
