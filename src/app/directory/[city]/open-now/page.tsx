import Shopfront, { artUrl } from "@/components/directory/Shopfront";
import DirectoryNav from "@/components/directory/DirectoryNav";
import type { Metadata } from "next";
import pool from "@/lib/db";
import { toTownOr404 } from "@/lib/town-fallback";
import { siteFromHeaders } from "@/lib/topic-page";
import { dirSchema, type Business } from "@/lib/directory";
import { catBySlug, DIR_CATEGORIES } from "@/lib/directory-categories";
import { parseHours, openNow } from "@/lib/opening-hours";
import { TZ } from "@/config/timezones";
import { mockupOf } from "@/config/design-cfg";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";
import { Crumbs, OsmCredit, PhotoHero } from "@/components/directory/parts";

/**
 * "Open now in {Town}": the businesses whose listed hours say they are open at this minute, by
 * field. Computed on every request from the listings' own hours, in the state's time zone.
 * ?c=category narrows it to one field.
 */
export const dynamic = "force-dynamic";

type Row = Pick<Business, "id" | "name" | "slug" | "category" | "city" | "address" | "phone" | "hours" | "claimed" | "rating_sum" | "rating_count">;

async function load(city: string) {
  const site = siteFromHeaders();
  await dirSchema();
  const { rows } = await pool.query<Row>(
    `SELECT id, name, slug, category, city, address, phone, hours, claimed, rating_sum, rating_count FROM businesses
      WHERE site_slug = $1 AND city_slug = $2 AND status = 'active' AND hours IS NOT NULL
      ORDER BY claimed DESC, rating_count DESC, name LIMIT 3000`, [site.slug, city]);
  return { site, rows };
}

export async function generateMetadata({ params }: { params: { city: string } }): Promise<Metadata> {
  const { site, rows } = await load(params.city);
  if (rows.length < 5) return { robots: { index: false } };
  const town = rows[0].city;
  return {
    title: `Open Now in ${town}, ${site.stateAbbr}: Restaurants, Pharmacies, Shops & Services`,
    description: `What's open right now in ${town}, ${site.state}: restaurants, pharmacies, auto repair, stores and services, from the hours of ${rows.length.toLocaleString("en-US")} local businesses. Updated every minute.`,
    alternates: { canonical: `https://${site.domain}/directory/${params.city}/open-now` },
  };
}

export default async function OpenNow({ params, searchParams }: { params: { city: string }; searchParams: { c?: string } }) {
  const { site, rows } = await load(params.city);
  if (!rows.length) return toTownOr404(site.slug, params.city);
  const town = rows[0].city;
  const tz = TZ[site.state] || "America/New_York";
  const m = mockupOf(site.slug);
  const ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  const open = rows.map((b) => ({ b, w: parseHours(b.hours) })).filter((x) => x.w).map((x) => ({ b: x.b, st: openNow(x.w!, tz) })).filter((x) => x.st.open);
  const byCat = new Map<string, typeof open>();
  for (const x of open) byCat.set(x.b.category, [...(byCat.get(x.b.category) || []), x]);
  const cats = DIR_CATEGORIES.filter((c) => byCat.has(c.slug));
  const only = searchParams.c && catBySlug(searchParams.c) && byCat.has(searchParams.c) ? searchParams.c : "";
  const shown = only ? cats.filter((c) => c.slug === only) : cats;
  const clock = new Intl.DateTimeFormat("en-US", { weekday: "long", hour: "numeric", minute: "2-digit", timeZone: tz, timeZoneName: "short" }).format(new Date());
  const faq = [
    [`What is open right now in ${town}?`, open.length ? `${open.length} businesses with listed hours are open in ${town} as of ${clock}, including ${cats.slice(0, 4).map((c) => `${byCat.get(c.slug)!.length} ${c.name.toLowerCase()}`).join(", ")}.` : `No business with listed hours is open in ${town} as of ${clock}.`],
    ["How do you know a business is open?", `From the opening hours on its listing in the ${site.name} Business Guide, in ${town}'s local time. Hours can change on holidays; call before you go.`],
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }) }} />
      <DirectoryNav site={site} />
      <PhotoHero photo={artUrl(site.slug, "hero", 1536)} ink={ink} acc={acc} kicker={clock}
        crumbs={<Crumbs domain={site.domain} items={[["Directory", "/directory"], [town, `/directory/${params.city}`], ["Open now", `/directory/${params.city}/open-now`]]} />}
        title={<>Open now in {town}</>}
        sub={<p>{open.length.toLocaleString("en-US")} businesses are open right now, from the hours on their listings.</p>} />
      <div className="bg-[#f6f5f1]">
        <main className="mx-auto max-w-[1160px] px-4 py-9">
          <div className="sticky top-0 z-20 -mx-4 flex gap-2 overflow-x-auto bg-[#f6f5f1]/95 px-4 py-3 backdrop-blur [scrollbar-width:none]">
            <a href={`/directory/${params.city}/open-now`} className={`shrink-0 rounded-full border px-3.5 py-1.5 text-[14px] font-bold ${only ? "border-gray-300 bg-white" : "border-gray-900 bg-gray-900 text-white"}`}>All · {open.length}</a>
            {cats.map((c) => <a key={c.slug} href={`/directory/${params.city}/open-now?c=${c.slug}`} className={`shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-[14px] font-bold ${only === c.slug ? "border-gray-900 bg-gray-900 text-white" : "border-gray-300 bg-white"}`}>{c.icon} {c.name} · {byCat.get(c.slug)!.length}</a>)}
          </div>
          {!open.length && <p className="mt-8 rounded-2xl bg-white p-5 text-[16px] shadow-sm">Nothing with listed hours is open in {town} right now.</p>}
          {shown.map((c) => (
            <section key={c.slug} className="mt-8">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="pf-display text-[24px] font-black md:text-[28px]"><span aria-hidden>{c.icon} </span>{c.name} open now <span className="font-sans text-[15px] font-bold text-gray-400">{byCat.get(c.slug)!.length}</span></h2>
                {!only && byCat.get(c.slug)!.length > 9 && <a href={`/directory/${params.city}/open-now?c=${c.slug}`} className="shrink-0 text-[14px] font-bold hover:underline" style={{ color: acc }}>See all ›</a>}
              </div>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {byCat.get(c.slug)!.slice(0, only ? 200 : 9).map(({ b, st }) => (
                  <li key={b.id} className="group flex flex-col bg-white p-4 pt-0 ring-1 ring-black/10">
                    <a href={`/directory/listing/${b.slug}`} tabIndex={-1} aria-hidden className="-mx-4 mb-3 block"><Shopfront site={site.slug} cat={c.slug} name={b.name} open /></a>
                    <a href={`/directory/listing/${b.slug}`} className="pf-display text-[18px] font-black leading-snug decoration-2 underline-offset-4 hover:underline">{b.name}</a>
                    {b.address && <p className="mt-0.5 truncate text-[13.5px] text-gray-500">{b.address}</p>}
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[12.5px] font-bold text-emerald-800"><span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" /></span>{st.label}</span>
                      {b.phone && <a href={`tel:${b.phone.replace(/[^\d+]/g, "")}`} className="shrink-0 rounded-full px-3 py-1 text-[13px] font-bold text-white" style={{ background: acc }}>Call</a>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <section className="mt-12">
            <h2 className="pf-display text-[24px] font-black md:text-[28px]">Questions people ask</h2>
            <div className="mt-4 divide-y divide-gray-200 rounded-2xl bg-white px-5 shadow-sm ring-1 ring-black/5">
              {faq.map(([q, a]) => <details key={q} className="group py-4"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[16px] font-bold">{q}<span className="text-[20px] transition group-open:rotate-45" style={{ color: acc }}>+</span></summary><p className="mt-2 text-[15px] text-gray-700">{a}</p></details>)}
            </div>
          </section>
          <OsmCredit />
        </main>
      </div>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
