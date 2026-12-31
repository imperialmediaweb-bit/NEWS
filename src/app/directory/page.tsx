import { kept } from "@/lib/kept";
import DirectoryNav from "@/components/directory/DirectoryNav";
import DirBannerView from "@/components/directory/DirBannerView";
import type { Metadata } from "next";
import ProfileFx from "@/components/directory/ProfileFx";
import Ic from "@/components/directory/Ic";
import { TZ } from "@/config/timezones";
import { rcPhase, RC_YEAR } from "@/lib/readers-choice";
import { siteFromHeaders } from "@/lib/topic-page";
import { categoryCounts, topCities, listBusinesses, dirSchema, collapseChains, liveDeals, bizHref, type Business } from "@/lib/directory";
import { DIR_CATEGORIES, DIR_GROUPS } from "@/lib/directory-categories";
import { mockupOf } from "@/config/design-cfg";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";
import { BizCard, OsmCredit } from "@/components/directory/parts";
import pool from "@/lib/db";
import { topicOfGroup } from "@/lib/directory-topics";
import Shopfront, { TownSign, artUrl, signSize } from "@/components/directory/Shopfront";
import { parseHours, openNow } from "@/lib/opening-hours";
import { catalog, priceLabel } from "@/lib/catalog";

/** /directory: the state's business directory hub, search by service and town. */
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const site = siteFromHeaders();
  return {
    title: `${site.state} Business Directory: Local Services, Restaurants & Shops`,
    description: `Find local businesses across ${site.state}: plumbers, electricians, restaurants, dentists, auto repair, salons and more, with phone numbers, hours and reader reviews. From ${site.name}.`,
    alternates: { canonical: `https://${site.domain}/directory` },
  };
}

export default async function DirectoryHub({ searchParams }: { searchParams: { q?: string; where?: string } }) {
  const site = siteFromHeaders();
  await dirSchema();
  const [counts, cities, featured] = await kept(`dir-top:${site.slug}`, () => Promise.all([categoryCounts(site.slug), topCities(site.slug, 36), listBusinesses(site.slug, { limit: 6 })]));
  let q = (searchParams.q || "").trim().slice(0, 80), where = (searchParams.where || "").trim().slice(0, 60);
  // plain-language search, no AI: "plumber in austin near me" -> plumber + town Austin
  if (q) {
    q = q.replace(/\b(near me|nearby|close to me|best|cheap|good|top rated|open now|please|i need( a| an)?|looking for( a| an)?)\b/gi, " ").replace(/\s+/g, " ").trim();
    if (!where) {
      const town = [...cities].sort((a, b) => b.city.length - a.city.length).find((c) => new RegExp(`\\b${c.city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(q));
      if (town) { where = town.city; q = q.replace(new RegExp(`\\b(in |near |around )?${town.city}\\b`, "i"), " ").replace(/\s+/g, " ").trim(); }
    }
    q = q.replace(/\b(in|near|around)$/i, "").trim() || q;
  }
  let results: Awaited<ReturnType<typeof listBusinesses>> = [];
  if (q) {
    const args: unknown[] = [site.slug, `%${q.toLowerCase()}%`];
    let extra = "";
    if (where) { args.push(`%${where.toLowerCase()}%`); extra = " AND lower(city) LIKE $3"; }
    const catHit = DIR_CATEGORIES.filter((c) => c.name.toLowerCase().includes(q.toLowerCase()) || c.one.toLowerCase().includes(q.toLowerCase().replace(/s$/, ""))).map((c) => c.slug);
    args.push(catHit);
    const { rows } = await pool.query(`SELECT * FROM businesses WHERE site_slug = $1 AND status = 'active' AND (lower(name) LIKE $2 OR category = ANY($${args.length}::text[]))${extra}
      ORDER BY (tier <> 'free') DESC, rating_count DESC, name LIMIT 40`, args);
    results = rows;
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const m = mockupOf(site.slug);
  const ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  const tz = TZ[site.state] || "America/New_York";
  // businesses added by their owners in the last 30 days
  const { rows: fresh } = q ? { rows: [] } : await kept(`dir-fresh:${site.slug}`, () => pool.query<{ name: string; slug: string; city: string; category: string }>(
    `SELECT name, slug, city, category FROM businesses WHERE site_slug = $1 AND status = 'active' AND source = 'owner' AND created_at > now() - interval '30 days' ORDER BY created_at DESC LIMIT 8`, [site.slug])).catch(() => ({ rows: [] }));
  const [{ rows: trending }, { rows: topRated }] = q ? [{ rows: [] }, { rows: [] }] as never : await Promise.all([
    // most-viewed listings this week (real visits)
    kept(`dir-trend:${site.slug}`, () => pool.query(`SELECT b.*, count(*)::int AS views FROM page_views pv JOIN sites s ON s.id = pv.site_id
       JOIN businesses b ON b.site_slug = s.slug AND pv.path = '/directory/listing/' || b.slug
      WHERE s.slug = $1 AND pv.created_at > now() - interval '7 days' AND b.status = 'active'
      GROUP BY b.id ORDER BY views DESC LIMIT 6`, [site.slug])).catch(() => ({ rows: [] })),
    // best average from reviews written in the last 30 days
    kept(`dir-rated:${site.slug}`, () => pool.query(`SELECT b.*, round(avg(r.rating)::numeric, 1) AS recent_avg, count(*)::int AS recent_n FROM business_reviews r JOIN businesses b ON b.id = r.business_id
      WHERE b.site_slug = $1 AND b.status = 'active' AND NOT r.hidden AND r.verified AND r.created_at > now() - interval '30 days'
      GROUP BY b.id ORDER BY avg(r.rating) DESC, count(*) DESC LIMIT 6`, [site.slug])).catch(() => ({ rows: [] })),
  ]);
  const c0 = cities[0];
  const H2 = ({ children }: { children: React.ReactNode }) => <h2 className="pf-display flex items-center gap-3 text-[26px] font-black md:text-[30px]" style={{ color: ink }}><span className="hidden" style={{ background: acc }} />{children}</h2>;
  // eight shops for "Open right now": lit windows are open this minute, dark ones are closed
  const [deals, { rows: hourly }] = q ? [[], { rows: [] as Business[] }] : await Promise.all([
    kept(`dir-deals:${site.slug}`, () => liveDeals(site.slug, { limit: 4 })).catch(() => []),
    kept(`dir-hour:${site.slug}`, () => pool.query<Business>(`SELECT * FROM businesses WHERE site_slug = $1 AND status = 'active' AND length(hours) > 6
      ORDER BY (tier <> 'free') DESC, claimed DESC, md5(slug || to_char(now(), 'YYYYMMDDHH24')) LIMIT 90`, [site.slug])).catch(() => ({ rows: [] as Business[] })),
  ]);
  const seen = new Set<string>();
  const lit = hourly.flatMap((b) => { const w = parseHours(b.hours); return w ? [{ b, st: openNow(w, tz) }] : []; });
  const pick = (open: boolean, n: number) => lit.filter((x) => x.st.open === open && !seen.has(x.b.category) && seen.add(x.b.category)).slice(0, n);
  const openShops = pick(true, 8), street8 = [...openShops.slice(0, 6), ...pick(false, 8)].slice(0, 8);
  if (street8.length < 8) street8.length = Math.min(street8.length, 4);
  const groupId = (g: string) => g.toLowerCase().replace(/[^a-z]+/g, "-");
  const blocks = DIR_GROUPS.map((g) => ({ g, cats: DIR_CATEGORIES.filter((c) => c.group === g && (counts[c.slug] || 0) > 0) })).filter((x) => x.cats.length);
  const FACE: Record<string, string> = { "Food & Drink": "restaurants", "Home Services": "hardware-stores", Health: "dentists", Auto: "auto-repair", "Beauty & Fitness": "barbers", "Professional Services": "lawyers", Shopping: "bookstores", "Travel & Fun": "hotels", Pets: "pet-stores" };
  const faqs: Array<[string, string]> = [
    [`How do I find a business in ${site.state}?`, `Search by name or trade, or pick your town. The directory lists ${total.toLocaleString("en-US")} businesses in ${site.state}${c0?.city ? `, the most in ${c0.city}` : ""}. Each page shows the phone, hours and reader reviews we have.`],
    ["How are businesses ranked?", "By the Express Score: verified reader reviews, a complete profile and owner verification. Nobody can pay for a better score. Paid spots at the top of a list carry a Featured badge."],
    ["Does it cost anything to use or to be listed?", "No. Searching is free, and so is a listing with hours, phone, map and reviews. Paid options are extra and optional."],
    ["How do I add or claim my business?", "Open the Add my business page, type the name and town, check the details and send. Our staff checks each business before it goes live, usually the same day."],
  ];
  const accD = `color-mix(in srgb, ${acc} 78%, #000)`;
  return (
    <>
      <ProfileFx />
      <DirectoryNav site={site} home />
      <section className="relative isolate overflow-hidden text-white" style={{ background: ink }}>
        <picture>
          <source media="(max-width: 640px)" srcSet={artUrl(site.slug, "hero-m", 720)} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={artUrl(site.slug, "hero", 1536)} alt="" fetchPriority="high" width={1536} height={1024} className="absolute inset-0 -z-10 h-full w-full object-cover object-[50%_78%]" />
        </picture>
        <div className="mx-auto flex min-h-[620px] max-w-[1100px] flex-col items-center px-4 pb-[300px] pt-12 text-center md:min-h-[min(700px,56vw)] md:pt-[5.2vw] [&_h1]:drop-shadow-[0_3px_10px_rgba(0,0,0,.65)]">
          <h1 className="pf-display text-[46px] font-black leading-[1] md:text-[84px]">Walk down Main Street</h1>
          <p className="mt-4 max-w-[640px] text-[18px] font-semibold drop-shadow-[0_2px_6px_rgba(0,0,0,.9)] md:text-[21px]">{total > 0 ? `${total.toLocaleString("en-US")} ${site.state} businesses, town by town. A lit window means they're open.` : `${site.state} businesses, town by town.`}</p>
          <form action="/directory" className="mt-7 flex w-full max-w-[760px] overflow-hidden rounded-lg bg-white shadow-[0_18px_50px_-10px_rgba(0,0,0,.8)]">
            <input name="q" defaultValue={[q, where && `in ${where}`].filter(Boolean).join(" ")} placeholder="What do you need, and where?" className="min-w-0 flex-1 px-5 py-5 text-[18px] text-gray-900 outline-none placeholder:text-gray-600" aria-label="What do you need, and where?" />
            <button className="px-6 text-[17px] font-black text-white md:px-9" style={{ background: accD }}>Search</button>
          </form>
        </div>
      </section>
      <div style={{ "--ink": ink, "--acc": acc, "--acc-d": accD } as React.CSSProperties}>
      <div className="bg-white">
      <main className="mx-auto max-w-[1280px] px-4 py-10">
        <DirBannerView site={site.slug} acc={acc} className="mb-10" />
        {q && (
          <section className="mb-12">
            <H2>{results.length} result{results.length === 1 ? "" : "s"} for “{q}”{where ? ` in ${where}` : ""}</H2>
            <div className="mt-5 grid gap-5 md:grid-cols-2">{collapseChains(results).map((b) => <BizCard key={b.id} b={b} acc={acc} showCity tz={tz} />)}</div>
          </section>
        )}
        {!q && (
          <section className="ms-side border-b border-black/10 pb-10">
            <header><h2>Browse by category</h2><p>Every block of the street is a trade. Pick one to see its shops.</p><a href={`#${groupId(blocks[0]?.g || "")}`}>See the whole street</a></header>
            <div className="ms-blocks">
              {blocks.map(({ g, cats }) => (
                <a key={g} href={`#${groupId(g)}`}>
                  <span className="ms-shop">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={artUrl(site.slug, FACE[g] || cats[0].slug, 360)} alt="" width={360} height={240} />
                  </span>
                  <span className="ms-count">{cats.reduce((n, c) => n + (counts[c.slug] || 0), 0).toLocaleString("en-US")}</span>
                  <b className="mt-1.5 block px-1 text-center text-[14.5px] leading-tight">{g}</b>
                </a>
              ))}
            </div>
          </section>
        )}
        {street8.length >= 4 && (
          <section className="ms-side border-b border-black/10 py-10">
            <header><h2>{openShops.length ? "Open right now" : "On the street"}</h2><p>Lit windows are open this minute, from the hours on each listing. Dark ones are closed.</p>{c0 && <a href={`/directory/${c0.city_slug}/open-now`}>All open in {c0.city}</a>}</header>
            <div className="grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-4">
              {street8.map(({ b, st }) => (
                <a key={b.id} href={bizHref(b)} className="group block text-center">
                  <Shopfront site={site.slug} cat={b.category} name={b.name} open={st.open} />
                  <b className="mt-2 block text-[15px] leading-tight group-hover:underline">{b.name}</b>
                  <span className="mt-0.5 block text-[14px] text-gray-600">{b.city}</span>
                  <span className={`text-[14px] font-bold ${st.open ? "text-emerald-700" : "text-gray-600"}`}>● {st.open ? "Open now" : "Closed"}</span>
                </a>
              ))}
            </div>
          </section>
        )}
        {cities.length > 0 && !q && (
          <section className="ms-side border-b border-black/10 py-10">
            <header><h2>Browse by town</h2><p>Find local businesses in {site.state} towns.</p></header>
            <div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{cities.slice(0, 6).map((c) => <TownSign key={c.city_slug} site={site.slug} city={c.city} href={`/directory/${c.city_slug}`} note={`${c.n.toLocaleString("en-US")} businesses`} />)}</div>
              <p className="mt-5 flex flex-wrap gap-x-5 gap-y-1.5 text-[15.5px]">{cities.slice(6).map((c) => <a key={c.city_slug} href={`/directory/${c.city_slug}`} className="py-1 font-semibold underline-offset-4 hover:underline">{c.city} <span className="font-normal text-gray-600">{c.n.toLocaleString("en-US")}</span></a>)}</p>
            </div>
          </section>
        )}
        {deals.length > 0 && (
          <section className="ms-side border-b border-black/10 py-10">
            <header><h2>Local coupons</h2><p>Posted by the businesses themselves.</p><a href="/directory/deals">View all coupons</a></header>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {deals.map((d) => (
                <a key={d.id} href={`/directory/coupon/${d.id}`} className="ms-ticket"><em aria-hidden>SAVE</em>
                  <span><b className="pf-display block text-[21px] leading-tight" style={{ color: accD }}>{d.title}</b><b className="mt-2 block text-[15px]">{d.biz_name}</b><span className="block text-[14px]">{d.city}</span><span className="mt-2 block text-[13.5px]">Until {new Date(d.expires_at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}</span></span>
                </a>
              ))}
            </div>
          </section>
        )}
        {blocks.map(({ g, cats }) => (
          <section key={g} id={groupId(g)} className="scroll-mt-6 pt-11">
            <div className="mb-4 flex items-end justify-between gap-3"><H2>{topicOfGroup(g)?.title || g}</H2>{topicOfGroup(g) && <a href={`/directory/topic/${topicOfGroup(g)!.slug}`} className="shrink-0 text-[15px] font-bold underline underline-offset-4" style={{ color: accD }}>See all</a>}</div>
            <div className="ms-street">
              {cats.map((c) => (
                <a key={c.slug} href={`/directory/category/${c.slug}`}>
                  <Shopfront site={site.slug} cat={c.slug} name={c.name} />
                  <span className="ms-count">{(counts[c.slug] || 0).toLocaleString("en-US")}</span>
                  <span className="ms-name">{c.name}</span>
                </a>
              ))}
            </div>
          </section>
        ))}
        <div className="h-12" />
        {!q && trending.length > 0 && (
          <section className="mb-12" data-fx="reveal">
            <H2>🔥 Trending in {site.state} this week</H2>
            <p className="mt-1 text-[15px] text-gray-600">The listings readers opened most in the last 7 days.</p>
            <div className="mt-5 grid gap-5 md:grid-cols-2">{collapseChains(trending as never[]).map((b: never) => <BizCard key={(b as { id: number }).id} b={b} acc={acc} showCity tz={tz} />)}</div>
          </section>
        )}
        {rcPhase() !== "results" && !q && (
          <a data-spot data-fx="reveal" href="/readers-choice" className="mb-12 flex flex-col items-start gap-4 rounded-3xl p-7 text-white shadow-sm md:flex-row md:items-center" style={{ background: acc }}>
            <Ic n="trophy" size={44} />
            <span className="min-w-0 flex-1"><span className="pf-display block text-[28px] font-black leading-tight">Readers&apos; Choice {RC_YEAR}</span><span className="block text-[15.5px] opacity-95">Vote for your favourite local businesses in {site.state}. One vote per person, and votes cannot be bought.</span></span>
            <span className="shrink-0 rounded-full bg-white px-6 py-3 text-[15px] font-black" style={{ color: acc }}>{rcPhase() === "open" ? "Vote now" : "See how it works"}</span>
          </a>
        )}
        {!q && topRated.length > 0 && (
          <section id="top-rated" className="mb-12 scroll-mt-24" data-fx="reveal">
            <H2>⭐ Top rated this month</H2>
            <p className="mt-1 text-[15px] text-gray-600">From reviews written in the last 30 days by readers who confirmed their email.</p>
            <div className="mt-5 grid gap-5 md:grid-cols-2">{collapseChains(topRated as never[]).map((b: never) => <BizCard key={(b as { id: number }).id} b={b} acc={acc} showCity tz={tz} />)}</div>
          </section>
        )}
        {fresh.length > 0 && (
          <section id="new" className="mb-12 scroll-mt-24" data-fx="reveal">
            <H2>New this month</H2>
            <p className="mt-1 text-[15px] text-gray-600">Businesses added by their owners in the last 30 days.</p>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {fresh.map((f) => <li key={f.slug}><a data-spot href={`/directory/listing/${f.slug}`} className="block rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5"><b className="block text-[15.5px] leading-snug">{f.name}</b><span className="text-[13px] text-gray-500">{DIR_CATEGORIES.find((c) => c.slug === f.category)?.name} · {f.city}</span></a></li>)}
            </ul>
          </section>
        )}
        {!q && featured.length > 0 && (
          <section className="mb-12">
            <H2>Featured businesses</H2>
            <div className="mt-5 grid gap-5 md:grid-cols-2">{collapseChains(featured).map((b) => <BizCard key={b.id} b={b} acc={acc} showCity tz={tz} />)}</div>
          </section>
        )}
        {!q && (
          <section className="mb-12 overflow-hidden rounded-3xl shadow-sm ring-1 ring-black/5 md:grid md:grid-cols-[38%_1fr]" data-fx="reveal">
            <div className="p-7 text-white" style={{ background: ink }}>
              <p className="pf-display text-[30px] font-black leading-tight">The Express Score</p>
              <p className="mt-2 text-[15px] opacity-90">One number from 0 to 100 on every business. Nobody can pay for it.</p>
            </div>
            <ol className="grid gap-5 bg-white p-7 sm:grid-cols-3">
              {[["55", "Reader reviews", "Stars from readers who confirmed their email."], ["30", "Complete profile", "Hours, phone, website, description and photo."], ["15", "Confirmed owner", "The owner claimed and checks the listing."]].map(([n, t, d]) => <li key={t}><span className="pf-display text-[34px] font-black" style={{ color: acc }}>{n}</span><span className="text-[13px] text-gray-500"> points</span><b className="block text-[16px]">{t}</b><span className="text-[14px] text-gray-600">{d}</span></li>)}
            </ol>
          </section>
        )}
        {!q && (
          <section className="mb-10" data-fx="reveal">
            <H2>For business owners</H2>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {([["Free listing", "$0", "Your page with hours, phone, photos and reviews, plus a free marketing kit. Customers can message you.", "/directory/join", "Add my business"],
                ...(["spotlight", "pro_ai"].map((id) => { const o = catalog(site.name).find((x) => x.id === id)!; return [o.name, priceLabel(o), o.blurb, o.href, id === "spotlight" ? "Get Spotlight" : "Open my account"] as const; }))] as const).map(([t, price, d, href, cta], i) => (
                <div key={t} data-spot className={`rounded-3xl bg-white p-6 shadow-sm ${i === 1 ? "ring-2" : "ring-1 ring-black/5"}`} style={i === 1 ? { ["--tw-ring-color" as string]: acc } as React.CSSProperties : undefined}>
                  <b className="pf-display block text-[22px]">{t}</b>
                  <p className="pf-display mt-1 text-[30px] font-black" style={{ color: acc }}>{price}</p>
                  <p className="mt-2 text-[14.5px] text-gray-700">{d}</p>
                  <a href={href} className="pf-btn mt-4 inline-block rounded-full px-5 py-2.5 text-[14px] font-black text-white" style={{ background: i === 1 ? acc : ink }}>{cta} ›</a>
                </div>
              ))}
            </div>
            <p className="mt-4 text-[14.5px]">Also: {catalog(site.name).filter((o) => o.group === "news").map((o, k) => <span key={o.id}>{k ? " · " : ""}<a href={o.href} className="font-bold underline">{o.name} ({priceLabel(o)})</a></span>)} · <a href="/directory/for-owners" className="font-black underline" style={{ color: acc }}>See everything we offer ›</a></p>
          </section>
        )}
        {!q && (
          <section className="mb-10">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map(([a, b]) => ({ "@type": "Question", name: a, acceptedAnswer: { "@type": "Answer", text: b } })) }).replace(/</g, "\\u003c") }} />
            <H2>{`About the ${site.state} business directory`}</H2>
            <dl className="mt-5 grid gap-x-10 gap-y-6 rounded-3xl bg-white p-6 ring-1 ring-black/5 md:grid-cols-2 md:p-8">{faqs.map(([a, b]) => <div key={a}><dt className="text-[17px] font-bold">{a}</dt><dd className="mt-1 text-[16px] leading-relaxed text-gray-700">{b}</dd></div>)}</dl>
            <p className="mt-4 text-[16px]"><a href="/directory/how-to-get-listed" className="font-bold underline">Everything about listings and claims</a></p>
          </section>
        )}
        <OsmCredit />
      </main>
      </div>
      <section className="text-white" style={{ background: ink }}>
        <div className="mx-auto grid max-w-[1280px] items-center gap-8 px-4 py-12 lg:grid-cols-[1fr_1.15fr]">
          <div>
            <h2 className="pf-display text-[42px] font-black leading-[1.02] md:text-[58px]">Your storefront is waiting.</h2>
            <p className="mt-4 max-w-[46ch] text-[18px] text-white/90">Put your name on the sign. A listing with your hours, phone, photos and reviews is free, and so is a coupon.</p>
            <p className="mt-6 flex flex-wrap items-center gap-5"><a href="/directory/join" className="rounded bg-white px-7 py-4 text-[18px] font-black" style={{ color: ink }}>Add your business free</a><a href="/directory/for-owners" className="font-bold underline underline-offset-4">What owners get</a></p>
          </div>
          <a href="/directory/join" className="ms-shop" aria-label="Add your business free">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={artUrl(site.slug, "vacant", 1536)} alt="" loading="lazy" width={1536} height={1024} />
            <span className="ms-sign" aria-hidden style={{ left: "32%", top: "24.5%", width: "42.5%", height: "10.5%" }}><span style={{ fontSize: signSize("Your name here") }}>Your name here</span></span>
          </a>
        </div>
      </section>
      </div>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
