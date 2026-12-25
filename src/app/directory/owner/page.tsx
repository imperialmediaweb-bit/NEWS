import DirectoryNav from "@/components/directory/DirectoryNav";
import type { Metadata } from "next";
import StickerKit from "@/components/directory/StickerKit";
import { rewardOf } from "@/lib/sticker-reward";
import ProEditor from "@/components/directory/ProEditor";
import PhotoPack from "@/components/directory/PhotoPack";
import AssistantPanel from "@/components/directory/AssistantPanel";
import GrowPanel from "@/components/directory/GrowPanel";
import Completeness from "@/components/directory/Completeness";
import { plaqueTier, plaquePaid, TIER_LABEL } from "@/lib/plaque";
import LogoUpload from "@/components/directory/LogoUpload";
import OwnerIdeas from "@/components/directory/OwnerIdeas";
import { aiSchema, cleanServices, hhmm, newToken } from "@/lib/ai-assistant";
import { packOf } from "@/lib/photo-pack";
import { proSchema, type Profile } from "@/lib/verified-pro";
import { rcPhase, voteLink, rcDate, RC_YEAR, RC_CLOSES, RC_RESULTS } from "@/lib/readers-choice";
import pool from "@/lib/db";
import { siteFromHeaders } from "@/lib/topic-page";
import { ownerBusinesses, ownerStats } from "@/lib/directory-owner";
import { testimonialSig } from "@/lib/guide-testimonials";
import ReviewLinkBox from "@/components/directory/ReviewLinkBox";
import EventForm from "@/components/directory/EventForm";
import BadgePicker from "@/components/directory/BadgePicker";
import { upcomingEvents } from "@/lib/business-events";
import { rank, isSpotlight, ownerPosition } from "@/lib/directory";
import { pressPageFor } from "@/config/press-industries";
import { catBySlug } from "@/lib/directory-categories";
import { mockupOf } from "@/config/design-cfg";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";
import { OwnerLogin, ReplyBox } from "@/components/directory/OwnerTools";
import SiteEditor from "@/components/directory/SiteEditor";
import BriefBox from "@/components/directory/BriefBox";
import OwnerAgent from "@/components/directory/OwnerAgent";
import { bizSiteFor, isLive } from "@/lib/business-site";

/**
 * Owner dashboard (sign-in by emailed link): for each listing the email has
 * claimed, the last 30 days (views, calls, website and directions clicks,
 * where readers came from: Google, Bing, ChatGPT...), its position in the
 * town's top 10 with the badge to embed, reviews with AI-drafted replies,
 * and links to post a deal, print the QR sign or get Business Spotlight.
 */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Business dashboard", robots: { index: false, follow: false } };

export default async function Owner({ searchParams }: { searchParams: { t?: string } }) {
  const site = siteFromHeaders();
  const m = mockupOf(site.slug);
  const ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  await proSchema();
  const own = searchParams.t ? await ownerBusinesses(searchParams.t, site.slug) : null;
  const rewards: Record<number, Awaited<ReturnType<typeof rewardOf>> | null> = {};
  for (const x of own?.businesses || []) rewards[x.id] = await rewardOf(x.id).catch(() => null);
  await aiSchema().catch(() => null);
  const eventsOf: Record<number, { id: number; title: string; starts_on: string }[]> = {};
  for (const x of own?.businesses || []) eventsOf[x.id] = await upcomingEvents({ businessId: x.id }, 5).catch(() => []);
  const bookingsOf: Record<number, Array<{ name: string; day: string; time: string; service: string | null; status: string; token: string }>> = {};
  const feedKeys: Record<number, string> = {};
  for (const x of own?.businesses || []) {
    bookingsOf[x.id] = (await pool.query(`SELECT name, to_char(day, 'Dy Mon DD') AS day, minute, service, status, token FROM assistant_bookings WHERE business_id = $1 AND day >= current_date ORDER BY day, minute LIMIT 30`, [x.id]).catch(() => ({ rows: [] }))).rows.map((r: { name: string; day: string; minute: number; service: string | null; status: string; token: string }) => ({ name: r.name, day: r.day, time: hhmm(r.minute), service: r.service, status: r.status, token: r.token }));
    if (x.ai_status === "active") feedKeys[x.id] = x.ai_feed_key || (await pool.query(`UPDATE businesses SET ai_feed_key = COALESCE(ai_feed_key, $2) WHERE id = $1 RETURNING ai_feed_key`, [x.id, newToken()]).catch(() => ({ rows: [{ ai_feed_key: "" }] }))).rows[0].ai_feed_key;
  }
  const packs: Record<number, string | null> = {};
  for (const x of own?.businesses || []) packs[x.id] = (await packOf(x.id).catch(() => null))?.status || null;
  if (!own) {
    return (
      <>
        <Header site={site} />
      <DirectoryNav site={site} />
        <section className="text-white" style={{ background: `radial-gradient(900px 380px at 90% 0%, ${acc}55, transparent 60%), ${ink}` }}>
          <div className="mx-auto max-w-[720px] px-4 pb-24 pt-12 text-center md:pt-16">
            <p className="text-[12.5px] font-black uppercase tracking-[.22em] text-white/70">{site.name} · For owners</p>
            <h1 className="pf-display mt-3 text-[36px] font-black leading-[1.05] md:text-[52px]">Your business dashboard</h1>
            <p className="mx-auto mt-4 max-w-[560px] text-[16.5px] leading-relaxed text-white/85">Reply to reviews, answer questions, post a free coupon, print your marketing kit and see who looked at your page.</p>
          </div>
        </section>
        <div className="bg-[#f6f5f1] pb-14">
          <main className="relative mx-auto -mt-16 max-w-[560px] px-4">
            <div className="rounded-3xl bg-white p-6 shadow-[0_30px_80px_-30px_rgba(0,0,0,.35)] ring-1 ring-black/5 md:p-8">
              <p className="text-[16px] text-gray-700">Enter the email you used to claim your listing and we&apos;ll send you a sign-in link. No password needed.</p>
              {searchParams.t && <p className="mt-4 rounded-xl bg-amber-50 p-3 font-semibold text-amber-800">That link has expired. Ask for a new one below.</p>}
              <OwnerLogin acc={acc} />
            </div>
            <div className="mt-6 grid grid-cols-3 gap-3 text-center text-[13px] font-bold text-gray-700">
              {[["⭐", "Reply to reviews"], ["🏷️", "Free coupon"], ["📈", "Page views"]].map(([i, t]) => <div key={t} className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-black/5"><p className="text-[22px]">{i}</p>{t}</div>)}
            </div>
            <p className="mt-6 text-center text-[14px] text-gray-500">Not listed yet? <a href="/directory/join" className="font-bold underline">Add or claim your business free</a>.</p>
          </main>
        </div>
        <Footer site={site} about={generateContent(site).footerAbout} />
      </>
    );
  }
  const { rows: orders } = await pool.query(
    `SELECT id, product, title, article_slug, status, business, website, city FROM paid_orders WHERE site_slug = $1 AND lower(email) = $2 AND status IN ('paid', 'published') ORDER BY id DESC LIMIT 20`,
    [site.slug, own.email]).catch(() => ({ rows: [] as Record<string, string>[] }));
  const firstBiz = own.businesses[0] as Record<string, string> | undefined;
  const lastOrder = orders[0] as Record<string, string> | undefined;
  const joinLink = lastOrder?.business ? `/directory/join?name=${encodeURIComponent(lastOrder.business)}${lastOrder.website ? `&website=${encodeURIComponent(lastOrder.website)}` : ""}${lastOrder.city ? `&city=${encodeURIComponent(lastOrder.city)}` : ""}` : "/directory/join";
  const cards: [string, string, string, string][] = [
    ...(firstBiz ? [] : [["🏢", "Add your business to the guide", `A free page in the ${site.state} Business Guide, with reviews and a contact button.`, joinLink] as [string, string, string, string]]),
    ["📣", "Publish news", `An opening, a new service, an award: in ${site.name} for $49, with free writing help.`, firstBiz ? pressPageFor(firstBiz.category) : "/press-release"],
    ["🌐", "Your own website", "Built for you; publish it when you like: $9 the first month, then $29/month, with a monthly article.", firstBiz ? "#site" : "/directory/join"],
    ["🎙️", "Meet the Owner", `Your story in ${site.name}, in your own words, with your photo: $79.`, firstBiz ? `/meet-the-owner?b=${firstBiz.slug}` : "/meet-the-owner"],
    ["🎉", "Grand opening", `Opening or a new location? Announce it in ${site.name}: $39.`, firstBiz ? `/grand-opening?b=${firstBiz.slug}` : "/grand-opening"],
    ["⭐", "First in your town", "Business Spotlight: the top of your field in your town for 12 months, $49.", firstBiz ? `/directory/join?b=${firstBiz.slug}` : "/directory/join"],
    ["🇺🇸", "All of America", "Your news on all 49 state news sites, $149.", "/all-50-states"],
  ];
  const items = await Promise.all(own.businesses.map(async (b: Record<string, never>) => {
    const [stats, ranking, { rows: reviews }, bsite, { rows: questions }, { rows: leads }] = await Promise.all([
      ownerStats(b.id as number),
      rank(site.slug, b.city_slug, b.category).catch(() => []),
      pool.query(`SELECT id, rating, body, name, owner_reply, created_at FROM business_reviews WHERE business_id = $1 AND verified AND NOT hidden ORDER BY created_at DESC LIMIT 30`, [b.id]),
      bizSiteFor(b.id as number).catch(() => null),
      pool.query(`SELECT q, answered, created_at FROM business_ai_questions WHERE business_id = $1 ORDER BY created_at DESC LIMIT 25`, [b.id]).catch(() => ({ rows: [] })),
      pool.query(`SELECT name, email, phone, message, created_at FROM business_leads WHERE business_id = $1 ORDER BY created_at DESC LIMIT 20`, [b.id]).catch(() => ({ rows: [] })),
    ]);
    const pos = ranking.findIndex((r) => r.name.toLowerCase() === String(b.name).toLowerCase());
    const coupon = await pool.query(`SELECT 1 FROM business_deals WHERE business_id = $1 AND status = 'live' AND expires_at >= current_date LIMIT 1`, [b.id]).then((r) => r.rows.length > 0).catch(() => false);
    const plaque = await plaqueTier(site.slug, b as never).catch(() => null);
    const plaqueOwned = plaque ? (await plaquePaid(b.id as number)).print : false;
    const standing = await ownerPosition(site.slug, b.city_slug as string, b.category as string, b.id as number).catch(() => null);
    return { b, stats, pos: ranking.length >= 5 ? pos : -1, reviews, bsite, questions, leads, standing, coupon, plaque, plaqueOwned };
  }));

  return (
    <>
      <Header site={site} />
      <DirectoryNav site={site} />
      <section className="text-white" style={{ background: `radial-gradient(900px 380px at 90% 0%, ${acc}55, transparent 60%), ${ink}` }}>
        <div className="mx-auto max-w-[1000px] px-4 py-10 md:py-12">
          <p className="text-[12.5px] font-black uppercase tracking-[.22em] text-white/70">{site.name} · Your account</p>
          <h1 className="pf-display mt-2 break-words text-[32px] font-black leading-tight md:text-[46px]">Welcome back</h1>
          <p className="mt-1 text-[15px] text-white/75">{own.email} · {own.businesses.length} {own.businesses.length === 1 ? "business" : "businesses"}</p>
          {own.businesses.length > 1 && <div className="mt-5 flex flex-wrap gap-2">{own.businesses.map((x: Record<string, never>) => <a key={x.id as number} href={`#biz-${x.id}`} className="rounded-full bg-white/10 px-3.5 py-1.5 text-[13.5px] font-bold ring-1 ring-white/20 hover:bg-white/20">{x.name as string}</a>)}</div>}
        </div>
      </section>
      <div className="bg-[#f6f5f1]">
      <main className="mx-auto max-w-[1000px] space-y-12 px-4 py-9">
        {orders.length > 0 && (
          <section>
            <h2 className="text-[24px] font-black">Your articles</h2>
            <ul className="mt-3 space-y-2">
              {orders.map((o: Record<string, string>) => (
                <li key={o.id} className="bg-white p-4 shadow-sm">
                  <p className="text-[16px] font-bold">{o.title}</p>
                  {o.article_slug ? (
                    <p className="mt-1 flex flex-wrap gap-x-4 text-[14px]">
                      <a href={`/${o.article_slug}`} className="underline">Read it</a>
                      <a href={`/certificate/${o.article_slug}`} className="underline">Certificate</a>
                      <a href={`/print/${o.article_slug}`} className="underline">Framed article (PDF)</a>
                    </p>
                  ) : <p className="mt-1 text-[14px] text-gray-500">Paid, going live shortly.</p>}
                </li>
              ))}
            </ul>
            {orders.some((o: Record<string, string>) => o.article_slug) && (() => {
              const first = orders.find((o: Record<string, string>) => o.article_slug) as Record<string, string>;
              const code = `<a href="https://${site.domain}/${first.article_slug}"><img src="https://${site.domain}/badge.svg" alt="As featured in ${site.name}" height="56"></a>`;
              return (
                <div className="mt-4 bg-white p-4 shadow-sm">
                  <p className="text-[16px] font-bold">Show it on your website</p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/badge.svg" alt={`As featured in ${site.name}`} className="mt-2 h-14 w-auto" />
                  <p className="mt-2 text-[14px] text-gray-700">Copy this code into your website; the badge links to your article:</p>
                  <textarea readOnly value={code} rows={3} className="mt-1 block w-full border border-gray-300 bg-gray-50 p-2 font-mono text-[12.5px]" />
                </div>
              );
            })()}
          </section>
        )}
        {items.length === 0 && orders.length === 0 && <p>Nothing yet for this email on {site.name}.</p>}
        {items.map(({ b, pos, reviews, bsite, questions, leads, standing, stats, coupon, plaque, plaqueOwned }) => {
          const cat = catBySlug(b.category as string);
          const badgeUrl = `https://${site.domain}/api/directory/top10?b=${b.slug}`;
          const pageUrl = `https://${site.domain}/directory/listing/${b.slug}`;
          return (
            <section key={b.id as number} id={`biz-${b.id}`} className="scroll-mt-20">
              <div className="rounded-3xl bg-white p-5 shadow-[0_20px_50px_-30px_rgba(0,0,0,.3)] ring-1 ring-black/5 md:p-7">
                <div className="flex items-center gap-4">
                  {(b as unknown as { logo_url?: string | null }).logo_url
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={(b as unknown as { logo_url: string }).logo_url} alt="" className="h-16 w-16 shrink-0 rounded-2xl bg-white object-contain p-1 ring-1 ring-black/10" />
                    : <span className="pf-display grid h-16 w-16 shrink-0 place-items-center rounded-2xl text-[24px] font-black text-white" style={{ background: `linear-gradient(145deg, ${acc}, ${ink})` }}>{String(b.name).replace(/[^A-Za-z0-9 ]/g, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</span>}
                  <div className="min-w-0">
                    <h2 className="pf-display text-[26px] font-black leading-tight md:text-[32px]"><a href={`/directory/listing/${b.slug}`} className="hover:underline">{b.name}</a></h2>
                    <p className="text-[14px] text-gray-500">{cat?.icon} {cat?.name} · {b.city}{isSpotlight(b as never) ? " · ★ Business Spotlight" : ""}</p>
                  </div>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-2.5 md:grid-cols-4">
                  {([["👀", "View my page", `/directory/listing/${b.slug}`], ["🏷️", "Post a free coupon", `/directory/deal?b=${b.slug}`], ["⭐", "Ask for reviews", `/directory/listing/${b.slug}#review`], ["📈", `${Number((stats as Record<string, number>)?.view || 0)} page views`, "#grow"]] as [string, string, string][]).map(([i, t, h]) => (
                    <a key={t} href={h} className="flex items-center gap-2.5 rounded-2xl bg-[#f6f5f1] px-3.5 py-3 text-[14px] font-bold text-gray-900 transition hover:-translate-y-0.5 hover:shadow-sm"><span className="text-[20px]">{i}</span>{t}</a>
                  ))}
                </div>
              </div>
              {(() => {
                const bb = b as unknown as { description?: string | null; photo_url?: string | null; logo_url?: string | null; hours?: string | null; website?: string | null; phone?: string | null };
                const edit = `/directory/join?b=${b.slug}`;
                return <Completeness acc={acc} ink={ink} steps={[
                  { label: "Write a full description", done: (bb.description || "").length >= 120, href: edit },
                  { label: "Add a photo", done: !!bb.photo_url, href: edit },
                  { label: "Upload your logo", done: !!bb.logo_url, href: `#logo-${b.id}` },
                  { label: "Add your opening hours", done: !!bb.hours, href: edit },
                  { label: "Add your website and phone", done: !!bb.website && !!bb.phone, href: edit },
                  { label: "Get your first review", done: reviews.length >= 1, href: `/directory/listing/${b.slug}#review` },
                  { label: "Reach 3 reviews", done: reviews.length >= 3, href: `/directory/listing/${b.slug}#review` },
                  { label: "Post a coupon (free with an EXPRESS code)", done: coupon, href: `/directory/deal?b=${b.slug}` },
                  { label: "Business Spotlight: top of your field + profile article", done: isSpotlight(b as never), href: edit, paid: "$49" },
                ]} />;
              })()}
              <a href={`/directory/banner?b=${b.slug}`} className="mt-5 flex items-center gap-4 rounded-3xl bg-white p-5 shadow-[0_20px_50px_-30px_rgba(0,0,0,.3)] ring-1 ring-black/5 transition hover:-translate-y-0.5 md:p-6">
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-[26px]" style={{ background: `${acc}18` }}>📣</span>
                <span className="min-w-0">
                  <span className="pf-display block text-[20px] font-black leading-tight text-gray-900">Put a banner in the {String(b.city)} guide</span>
                  <span className="mt-1 block text-[14px] text-gray-600">On the guide&rsquo;s pages for your town, never next to competitors. 3 days $19 · 7 days $39 ›</span>
                </span>
              </a>
              {plaque && (
                <a href={`/directory/plaque/${b.slug}`} className="mt-5 flex items-center gap-4 rounded-3xl p-5 text-white shadow-lg md:p-6" style={{ background: "linear-gradient(135deg,#2a2118,#1a1511)" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/directory/plaque-badge?b=${b.slug}`} alt="" width={76} height={76} className="shrink-0 rounded-full" />
                  <span>
                    <span className="block text-[12px] font-black uppercase tracking-[.22em] text-amber-300">🏆 Readers&rsquo; Choice</span>
                    <span className="pf-display mt-1 block text-[21px] font-black leading-tight">You are a{plaque === "nominee" ? "n" : ""} {TIER_LABEL[plaque]}</span>
                    <span className="mt-1 block text-[14px] text-white/70">{plaqueOwned ? "Your award plaque is ready: print it or download it for Facebook ›" : "Get your award plaque for the wall, your website and Facebook ›"}</span>
                  </span>
                </a>
              )}
              <p className="mt-4 bg-white p-4 text-[15px] shadow-sm">✅ Your page is live on {site.name} and optimized to be found: it carries the structured data Google and AI assistants read (your hours, address, services and reviews), it is in our sitemaps, and it is open to ChatGPT, Claude, Gemini, Perplexity and Copilot. The same way you found us, your customers can find you.</p>
              <ReviewLinkBox url={`https://${site.domain}/directory/listing/${b.slug}#review`} name={String(b.name)} />
              <BadgePicker token={searchParams.t!} businessId={b.id as number} current={(b as unknown as { badges?: string[] | null }).badges || []} />
              <EventForm token={searchParams.t!} businessId={b.id as number} events={eventsOf[b.id as number] || []} />
              <a href={`/directory/testimonial?b=${b.id}&s=${testimonialSig(Number(b.id))}`} className="mt-4 block rounded-lg bg-amber-50 p-4 text-[15px] ring-1 ring-amber-200 hover:bg-amber-100"><b>★ How has the guide been for you?</b> <span className="text-gray-700">Leave a short review of your experience with {site.name}. Optional ›</span></a>
              <div id={`logo-${b.id}`} className="scroll-mt-24" />
              <LogoUpload token={searchParams.t!} businessId={b.id as number} current={(b as unknown as { logo_url?: string | null }).logo_url || null} acc={acc} />
              <div id="grow" className="scroll-mt-20" />
              <GrowPanel siteName={site.name} slug={String(b.slug)} city={String(b.city)} catName={cat?.name || "businesses"} acc={acc} ink={ink}
                standing={standing ? { position: standing.position, total: standing.total } : null} views={Number((stats as Record<string, number>)?.view || 0)}
                has={{ spotlight: isSpotlight(b as never), pro: (b as unknown as { pro_status?: string }).pro_status === "active", ai: (b as unknown as { ai_status?: string }).ai_status === "active" }} />
              <StickerKit token={searchParams.t!} businessId={b.id as number} slug={String(b.slug)} domain={site.domain} siteName={site.name} acc={acc} ink={ink}
                status={rewards[b.id as number]?.status === "approved" ? (rewards[b.id as number]?.used_order ? "used" : "approved") : "none"} />
              <AssistantPanel token={searchParams.t!} businessId={b.id as number} slug={String(b.slug)} domain={site.domain} acc={acc}
                active={(b as unknown as { ai_status?: string }).ai_status === "active"} hasHours={!!b.hours}
                initial={cleanServices((b as unknown as { ai_services?: unknown }).ai_services)} greeting0={String((b as unknown as { ai_greeting?: string | null }).ai_greeting || "")} bookings={bookingsOf[b.id as number] || []}
                proOn={(b as unknown as { pro_status?: string }).pro_status === "active"} feedKey={feedKeys[b.id as number] || ""} ical0={String((b as unknown as { ai_ical_url?: string | null }).ai_ical_url || "")} />
              <PhotoPack token={searchParams.t!} businessId={b.id as number} name={String(b.name)} line={`${cat?.name || ""} · ${b.city}, ${site.stateAbbr}`} siteName={site.name} domain={site.domain} acc={acc}
                rating={Number(b.rating_count) > 0 ? `★ ${(Number(b.rating_sum) / Number(b.rating_count)).toFixed(1)} · ${b.rating_count} reviews` : ""} status={packs[b.id as number]} />
              <ProEditor token={searchParams.t!} businessId={b.id as number} initial={(b as unknown as { profile?: Profile | null }).profile || null}
                active={(b as unknown as { pro_status?: string }).pro_status === "active" || (!!bsite && isLive(bsite))} acc={acc} />
              {rcPhase() === "open" && (() => {
                const link = voteLink(site.domain, b as unknown as { city_slug: string; category: string; slug: string });
                const msg = `We're nominated for ${site.name} Readers' Choice ${RC_YEAR}! If you like working with us, please vote for ${String(b.name)} here: ${link}`;
                return (
                  <div className="mt-3 rounded-xl bg-amber-50 p-5 ring-1 ring-amber-200">
                    <p className="text-[17px] font-black">🏆 You&apos;re nominated: Readers&apos; Choice {RC_YEAR}</p>
                    <p className="mt-1 text-[14.5px] text-gray-700">Readers vote for the best {cat?.name.toLowerCase()} in {String(b.city)} until {rcDate(RC_CLOSES)}. Share your vote link with customers; the winner is announced {rcDate(RC_RESULTS)}.</p>
                    <input readOnly value={link} className="mt-3 w-full rounded border border-amber-300 bg-white px-3 py-2 text-[13.5px]" />
                    <p className="mt-3 flex flex-wrap gap-2 text-[14px] font-bold">
                      <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`} target="_blank" rel="noopener" className="rounded bg-[#1877f2] px-3 py-1.5 text-white">Share on Facebook</a>
                      <a href={`mailto:?subject=${encodeURIComponent(`Vote for ${String(b.name)}`)}&body=${encodeURIComponent(msg)}`} className="rounded bg-gray-900 px-3 py-1.5 text-white">Email customers</a>
                      <a href={`sms:?&body=${encodeURIComponent(msg)}`} className="rounded bg-green-700 px-3 py-1.5 text-white">Text customers</a>
                    </p>
                  </div>
                );
              })()}
              {standing && (() => {
                const paid = !!bsite && isLive(bsite);
                return (
                  <div className="mt-3 bg-white p-5 shadow-sm ring-2" style={{ ["--tw-ring-color" as string]: acc } as React.CSSProperties}>
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <p className="text-[12px] font-bold uppercase tracking-wider text-gray-500">Your place in {String(b.city)}</p>
                        <p className="mt-1 text-[30px] font-black leading-none">#{standing.position} <span className="text-[17px] font-bold text-gray-500">of {standing.total} {cat?.name.toLowerCase()}</span></p>
                      </div>
                      <p className="rounded bg-gray-900 px-3 py-1.5 text-[15px] font-black text-white">Express Score {standing.score.total}/100</p>
                    </div>
                    {standing.above && (
                      <p className="mt-3 text-[15px]">
                        {paid ? <>Just above you: <b>{standing.above.name}</b>, {standing.above.gap} point{standing.above.gap === 1 ? "" : "s"} ahead.</> : <>The business just above you is <b>{standing.above.gap} point{standing.above.gap === 1 ? "" : "s"}</b> ahead. <span className="text-gray-500">(See who it is with your website subscription.)</span></>}
                      </p>
                    )}
                    {standing.tips.length > 0 && (
                      <div className="mt-3">
                        <p className="text-[13px] font-bold uppercase tracking-wider text-gray-500">Climb for free</p>
                        <ul className="mt-1 space-y-1 text-[15px]">{standing.tips.map((t) => <li key={t.text}>➕ {t.text} <b style={{ color: acc }}>+{t.points} points</b></li>)}</ul>
                      </div>
                    )}
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      {paid
                        ? <a href={`/directory/owner/certificate?t=${encodeURIComponent(searchParams.t!)}&b=${b.id}`} target="_blank" className="rounded-full px-5 py-2.5 text-[14px] font-black text-white" style={{ background: acc }}>🏅 Print this month&apos;s certificate</a>
                        : <span className="rounded-full border-2 border-dashed border-gray-300 px-5 py-2.5 text-[14px] font-bold text-gray-500">🏅 Monthly certificate: included with your website (from $9)</span>}
                    </div>
                  </div>
                );
              })()}
              <OwnerAgent token={searchParams.t!} businessId={b.id as number} businessName={String(b.name)} businessSlug={String(b.slug)} email={own.email} website={b.website as string | null} siteName={site.name} acc={acc} />
              <BriefBox token={searchParams.t!} businessId={b.id as number} siteName={site.name} included={!!bsite && isLive(bsite)} acc={acc} />
              <div id="site" className="mt-5 scroll-mt-24"><SiteEditor token={searchParams.t!} businessId={b.id as number} acc={acc} live={!!bsite && isLive(bsite)} initial={bsite ? { slug: bsite.slug, status: bsite.status, theme: bsite.theme, accent: bsite.accent, tagline: bsite.tagline, about: bsite.about, services: bsite.services, faqs: bsite.faqs, gallery: bsite.gallery, hero_url: bsite.hero_url, cta_label: bsite.cta_label, contact_email: bsite.contact_email } : null} /></div>
              {(questions.length > 0 || leads.length > 0) && (
                <div className="mt-5 grid gap-5 md:grid-cols-2">
                  <div className="bg-white p-4 shadow-sm">
                    <p className="text-[12px] font-bold uppercase tracking-wider text-gray-500">What customers asked the AI</p>
                    <ul className="mt-2 space-y-1.5 text-[14px]">{questions.map((q: { q: string; answered: boolean }, i: number) => <li key={i}>{q.answered ? "✅" : "❓"} {q.q}</li>)}</ul>
                    {questions.some((q: { answered: boolean }) => !q.answered) && <p className="mt-2 text-[12.5px] text-gray-500">❓ = your page didn&apos;t have the answer. Add it to your website&apos;s questions.</p>}
                  </div>
                  <div className="bg-white p-4 shadow-sm">
                    <p className="text-[12px] font-bold uppercase tracking-wider text-gray-500">Messages from your website</p>
                    {leads.length ? <ul className="mt-2 space-y-2 text-[14px]">{leads.map((l: { name: string; email: string | null; phone: string | null; message: string }, i: number) => <li key={i} className="border-b pb-2"><b>{l.name}</b> {l.email || ""} {l.phone || ""}<br />{l.message}</li>)}</ul> : <p className="mt-2 text-[14px] text-gray-500">None yet.</p>}
                  </div>
                </div>
              )}
              <div className="mt-5 grid gap-5 md:grid-cols-[1fr_260px]">
                <div>
                  <h3 className="text-[19px] font-black">Reviews ({reviews.length})</h3>
                  {reviews.length ? reviews.map((r: { id: number; rating: number; body: string; name: string; owner_reply: string | null }) => (
                    <div key={r.id} className="mt-3 border-l-4 bg-white p-4" style={{ borderColor: acc }}>
                      <p className="text-amber-500">{"★".repeat(r.rating)}<span className="text-gray-300">{"★".repeat(5 - r.rating)}</span> <span className="text-[13px] text-gray-500">{r.name}</span></p>
                      <p className="mt-1 text-[15px]">{r.body}</p>
                      <ReplyBox token={searchParams.t!} reviewId={r.id} current={r.owner_reply} acc={acc} />
                    </div>
                  )) : <p className="mt-2 text-[15px] text-gray-600">No reviews yet. Print your free QR sign and ask happy customers to scan it.</p>}
                </div>
                <aside className="space-y-3">
                  {pos >= 0 ? (
                    <div className="bg-white p-4 text-center shadow-sm">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/directory/top10?b=${b.slug}`} alt="Top 10 badge" className="mx-auto h-36 w-36" />
                      <p className="mt-2 text-[14px] font-bold">You&apos;re #{pos + 1} in {b.city}!</p>
                      <textarea readOnly value={`<a href="${pageUrl}" target="_blank" rel="noopener"><img src="${badgeUrl}" alt="Top 10 ${cat?.name || ""} in ${b.city}" width="160" height="160"></a>`} className="mt-2 h-20 w-full border p-2 font-mono text-[10.5px]" aria-label="Badge code for your website" />
                      <p className="text-[12px] text-gray-500">Paste this on your website.</p>
                    </div>
                  ) : <div className="bg-white p-4 text-[14px] shadow-sm">Not in your town&apos;s top 10 yet. Reviews, hours, a description and photos move you up.</div>}
                  <a href={`/api/directory/qr?b=${b.slug}&format=sign`} target="_blank" rel="noopener" className="block bg-white p-4 text-[14px] font-bold shadow-sm hover:underline">🖨 Print your “Review us” QR sign</a>
                  <a href={`/directory/deal?b=${b.slug}`} className="block bg-white p-4 text-[14px] font-bold shadow-sm hover:underline">🏷 Post a deal ($19)</a>
                  <a href={`/directory/join?b=${b.slug}`} className="block p-4 text-[14px] font-black text-white" style={{ background: acc }}>★ Business Spotlight ($49): top of your town for 12 months</a>
                </aside>
              </div>
              <OwnerIdeas token={searchParams.t!} businessId={b.id as number} acc={acc} />
            </section>
          );
        })}
        <section>
          <h2 className="text-[22px] font-black">What you can do, whenever you like</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map(([i, t, d, href]) => (
              <a key={t} href={href} className="block rounded-2xl bg-white p-4 ring-1 ring-black/10 transition hover:ring-gray-900">
                <p className="text-[16px] font-bold"><span aria-hidden>{i} </span>{t}</p>
                <p className="mt-1 text-[14px] text-gray-600">{d}</p>
                <p className="mt-2 text-[13px] font-semibold text-gray-500">Learn more ›</p>
              </a>
            ))}
          </div>
        </section>
      </main>
      </div>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
