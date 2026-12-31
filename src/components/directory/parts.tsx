import { pic } from "@/lib/pic";
import type { Business } from "@/lib/directory";
import { expressScore } from "@/lib/express-score";
import { badgesFor } from "@/lib/badge-list";
import { parseHours, openNow } from "@/lib/opening-hours";
import Shopfront, { ShopHero } from "@/components/directory/Shopfront";
import Ic from "@/components/directory/Ic";
import { isSpotlight, ratingOf, bizHref } from "@/lib/directory";
import { catBySlug } from "@/lib/directory-categories";

export function Stars({ value, count, size = 15 }: { value: number | null; count: number; size?: number }) {
  if (!count || value == null) return <span className="text-[13px] text-gray-500">No reviews yet</span>;
  const full = Math.round(value);
  return (
    <span className="inline-flex items-center gap-1.5" aria-label={`Rated ${value} out of 5 from ${count} review${count === 1 ? "" : "s"}`}>
      <span style={{ fontSize: size, letterSpacing: 1 }} className="text-amber-500">{"★".repeat(full)}<span className="text-gray-300">{"★".repeat(5 - full)}</span></span>
      <b className="text-[13px]">{value.toFixed(1)}</b><span className="text-[13px] text-gray-500">({count})</span>
    </span>
  );
}

export function BizCard({ b, acc, showCity = false, tz, compare = false }: { compare?: boolean; b: Business & { locations?: number; branches?: Array<{ slug: string; address: string | null; phone: string | null }> }; acc: string; showCity?: boolean; tz?: string }) {
  const spot = isSpotlight(b);
  const cat = catBySlug(b.category);
  const score = expressScore(b).total;
  const ranked = b.rating_count > 0 || b.claimed; // a score means something only with reviews or a confirmed owner
  const week = tz ? parseHours(b.hours) : null;
  const st = week && tz ? openNow(week, tz) : null;
  const logo = (b as unknown as { logo_url?: string | null }).logo_url;
  const multi = (b.branches?.length || 0) > 1;
  const badges = badgesFor(b as { badges?: string[] | null; claimed?: boolean });
  return (
    <article className={`relative flex gap-4 border-t border-black/15 bg-white p-4 sm:gap-6 ${spot ? "outline outline-2 -outline-offset-2" : ""}`} style={spot ? { outlineColor: acc } : undefined}>
      <a href={bizHref(b)} className="relative w-[118px] shrink-0 self-start sm:w-[196px]" tabIndex={-1} aria-hidden>
        {spot && <span className="absolute -left-1.5 top-2 z-10 -rotate-6 px-2.5 py-1 text-[12px] font-black text-white shadow" style={{ background: `color-mix(in srgb, ${acc} 78%, #000)` }}>Featured</span>}
        {b.photo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={pic(b.photo_url, 480)} alt="" loading="lazy" className="aspect-[3/2] w-full object-cover" />
        ) : <Shopfront site={b.site_slug} cat={b.category} name={b.name} open={st ? st.open : null} />}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {logo && !b.photo_url && <img src={pic(logo, 160)} alt="" loading="lazy" className="absolute -bottom-2 left-2 h-11 w-11 rounded-full bg-white object-contain p-1 shadow ring-1 ring-black/10" />}
      </a>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
          <div className="min-w-0 flex-1 basis-[190px]">
            <h3 className="pf-display text-[20px] font-black leading-snug md:text-[23px]"><a href={bizHref(b)} className="decoration-2 underline-offset-4 hover:underline">{b.name}</a></h3>
            <p className="mt-0.5 text-[14.5px] text-gray-600">{cat?.name}{spot || b.parent_id ? ", sponsored" : ""}</p>
            {!multi && (b.address || showCity) && <p className="mt-1.5 flex gap-1.5 text-[15px] text-gray-800"><Ic n="pin" size={15} className="mt-1 shrink-0" />{[b.address, b.city].filter(Boolean).join(", ")}</p>}
          </div>
          <div className="text-[14.5px] leading-snug">
            {st && <p className={`font-bold ${st.open ? "text-emerald-700" : "text-gray-700"}`}>{st.label}</p>}
            {b.rating_count > 0 ? <p className="mt-1"><Stars value={ratingOf(b)} count={b.rating_count} /></p> : <p className="mt-0.5 text-gray-500">No reviews yet</p>}
            {b.claimed && <p className="mt-1 font-bold text-emerald-800">✓ Details confirmed by the business</p>}
            {ranked && <p className="mt-0.5 text-gray-700" title="Express Score, 0-100: reviews, complete profile, confirmed owner. It cannot be bought.">Express Score <b>{score}</b></p>}
          </div>
        </div>
        {multi && (
          <details className="mt-1.5">
            <summary className="cursor-pointer text-[13.5px] font-bold" style={{ color: acc }}>{b.branches!.length} locations in {b.city}</summary>
            <ul className="mt-1.5 space-y-1 text-[13.5px]">
              {b.branches!.map((x) => (
                <li key={x.slug}><a href={`/directory/listing/${x.slug}`} className="hover:underline">{x.address || "Location"}</a>{x.phone ? <> · <a href={`tel:${x.phone.replace(/[^\d+]/g, "")}`} style={{ color: acc }}>{x.phone}</a></> : null}</li>
              ))}
            </ul>
          </details>
        )}
        {b.description && <p className="mt-2 line-clamp-2 text-[14.5px] leading-relaxed text-gray-700">{b.description}</p>}
        {badges.length > 0 && <p className="mt-2 flex flex-wrap gap-1.5">{badges.slice(0, 3).map(([k, ic, label]) => <span key={k} className="rounded-full bg-gray-50 px-2.5 py-0.5 text-[12px] font-semibold text-gray-700 ring-1 ring-black/5">{ic} {label}</span>)}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[13.5px] font-bold">
          {b.phone && !multi && <a href={`tel:${b.phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center rounded-full px-3.5 py-1.5 text-white transition hover:opacity-90" style={{ background: acc }}><Ic n="phone" size={14} className="mr-1.5" />{b.phone}</a>}
          {b.website && <a href={b.website} target="_blank" rel={spot ? "sponsored noopener" : "nofollow noopener"} className="inline-flex items-center rounded-full px-3.5 py-1.5 ring-1 ring-gray-300 transition hover:ring-gray-900"><Ic n="globe" size={14} className="mr-1.5" />Website</a>}
          {compare && b.claimed && <a href={`${bizHref(b)}#message`} className="inline-flex items-center rounded-full px-3.5 py-1.5 ring-1 ring-gray-300 transition hover:ring-gray-900"><Ic n="message" size={14} className="mr-1.5" />Message</a>}
          {compare && <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-gray-600 ring-1 ring-gray-200 transition hover:ring-gray-900"><input type="checkbox" data-compare value={b.slug} data-name={b.name} className="h-3.5 w-3.5 accent-gray-900" />Compare</label>}
          <a href={bizHref(b)} className="ml-auto text-gray-700 hover:underline">Details ›</a>
        </div>
      </div>
    </article>
  );
}

export function Crumbs({ items, domain }: { items: Array<[string, string]>; domain: string }) {
  const ld = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `https://${domain}${path}` })) };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <nav aria-label="Breadcrumb" className="text-[13px] font-semibold opacity-80">
        {items.map(([name, path], i) => <span key={path}>{i > 0 && " › "}{i < items.length - 1 ? <a href={path} className="hover:underline">{name}</a> : name}</span>)}
      </nav>
    </>
  );
}

export const OsmCredit = () => (
  <p className="mt-10 text-[12.5px] text-gray-500">Some business details come from <a href="https://www.openstreetmap.org/copyright" className="underline" rel="noopener" target="_blank">OpenStreetMap</a> contributors (ODbL) and may be out of date. Owners can claim, correct or remove their listing for free. <a href="/directory/terms" className="underline">Directory terms &amp; data sources</a>.</p>
);


/** Photo hero shared by the directory pages: full-bleed photo, dark gradient, serif title, optional side slot. */
export function PhotoHero({ photo, shop, ink, acc, crumbs, kicker, title, sub, side }: { photo?: string | null; ink: string; acc: string; crumbs: React.ReactNode; kicker?: string; title: React.ReactNode; shop?: { site: string; cat: string; name: string }; sub?: React.ReactNode; side?: React.ReactNode }) {
  if (shop) return (
    <>
      <ShopHero {...shop} open neon={false} />
      <section className="bg-white">
        <div className={`mx-auto grid max-w-[1280px] gap-8 px-4 pb-8 pt-7 ${side ? "lg:grid-cols-[1.3fr_1fr] lg:items-end" : ""}`}>
          <div>
            {crumbs}
            <h1 className="pf-display mt-3 text-[38px] font-black leading-[1.03] md:text-[62px]" style={{ color: ink }}>{title}</h1>
            {sub && <div className="mt-3 max-w-[760px] text-[17.5px] leading-relaxed text-gray-800">{sub}</div>}
            {kicker && <p className="mt-2 text-[14px] text-gray-600">{kicker}</p>}
          </div>
          {side}
        </div>
      </section>
    </>
  );
  return (
    <section className="relative overflow-hidden text-white" style={{ background: ink }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {photo && <img src={photo} alt="" className="absolute inset-0 h-full w-full object-cover" />}
      <div aria-hidden className="absolute inset-0" style={{ background: `linear-gradient(90deg, ${ink}f2 0%, ${ink}c8 50%, ${ink}66 100%), linear-gradient(0deg, #000a 0%, transparent 45%)` }} />
      <div className={`relative mx-auto grid max-w-[1160px] gap-8 px-4 pb-11 pt-8 md:pb-14 ${side ? "lg:grid-cols-[1.3fr_1fr] lg:items-end" : ""}`}>
        <div>
          {crumbs}
          {kicker && <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-black/30 px-3 py-1 text-[12px] font-bold uppercase tracking-[.18em] ring-1 ring-white/25 backdrop-blur"><span className="h-1.5 w-1.5 rounded-full" style={{ background: acc }} />{kicker}</p>}
          <h1 className="mt-4 font-serif text-[36px] font-black leading-[1.03] tracking-tight drop-shadow md:text-[58px]">{title}</h1>
          {sub && <div className="mt-3 max-w-[640px] text-[16.5px] leading-relaxed text-white/85 md:text-[18px]">{sub}</div>}
        </div>
        {side}
      </div>
    </section>
  );
}
