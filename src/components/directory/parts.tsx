import type { Business } from "@/lib/directory";
import { expressScore } from "@/lib/express-score";
import { badgesFor } from "@/lib/business-badges";
import { parseHours, openNow } from "@/lib/opening-hours";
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
  const week = tz ? parseHours(b.hours) : null;
  const st = week && tz ? openNow(week, tz) : null;
  return (
    <article data-spot data-fx="reveal" className={`relative flex gap-4 rounded-2xl bg-white p-4 shadow-sm md:p-5 ${spot ? "ring-2" : "ring-1 ring-black/5"}`} style={spot ? { ["--tw-ring-color" as string]: acc } as React.CSSProperties : undefined}>
      {spot && <span className="absolute -top-3 left-5 rounded-full px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-white shadow" style={{ background: acc }}>Featured · Sponsored</span>}
      {b.photo_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={b.photo_url} alt={b.name} loading="lazy" className="h-20 w-20 shrink-0 rounded-xl object-cover md:h-28 md:w-28" />
      ) : (
        <span aria-hidden className="grid h-20 w-20 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-gray-50 to-gray-200 text-[34px] md:h-28 md:w-28">{cat?.icon || "🏪"}</span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <h3 className="pf-display text-[19px] font-black leading-snug md:text-[22px]"><a href={bizHref(b)} className="hover:underline">{b.name}</a>{b.claimed && <span className="ml-2 inline-block translate-y-[-2px] rounded-full bg-green-50 px-2 py-0.5 align-middle font-sans text-[11px] font-bold text-green-800 ring-1 ring-green-200">✓ Owner confirmed</span>}</h3>
          <span className="shrink-0 rounded-lg bg-gray-900 px-2 py-1 text-center text-[13px] font-black leading-none text-white" title="Express Score, 0-100: reviews, complete profile, confirmed owner. It cannot be bought.">{score}<span className="block text-[11px] font-semibold opacity-80">score</span></span>
        </div>
        <p className="mt-0.5 text-[13px] font-semibold text-gray-500">{cat?.name}{showCity || !b.address || (b.branches?.length || 0) > 1 ? ` · ${b.city}` : ""}{b.address && (b.branches?.length || 0) <= 1 ? ` · ${b.address}` : ""}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          <Stars value={ratingOf(b)} count={b.rating_count} />
          {st && <span className={`text-[13px] font-bold ${st.open ? "text-emerald-700" : "text-gray-500"}`}><span className={`mr-1.5 inline-block h-2 w-2 rounded-full ${st.open ? "bg-emerald-500" : "bg-gray-400"}`} />{st.label}</span>}
        </div>
        {(b.branches?.length || 0) > 1 && (
          <details className="mt-1.5">
            <summary className="cursor-pointer text-[13.5px] font-bold" style={{ color: acc }}>{b.branches!.length} locations in {b.city}</summary>
            <ul className="mt-1.5 space-y-1 text-[13.5px]">
              {b.branches!.map((x) => (
                <li key={x.slug}><a href={`/directory/listing/${x.slug}`} className="hover:underline">{x.address || "Location"}</a>{x.phone ? <> · <a href={`tel:${x.phone.replace(/[^\d+]/g, "")}`} style={{ color: acc }}>{x.phone}</a></> : null}</li>
              ))}
            </ul>
          </details>
        )}
        {b.description && <p className="mt-1.5 line-clamp-2 text-[14.5px] text-gray-700">{b.description}</p>}
        {badgesFor(b as { badges?: string[] | null; claimed?: boolean }).length > 0 && <p className="mt-2 flex flex-wrap gap-1.5">{badgesFor(b as { badges?: string[] | null; claimed?: boolean }).slice(0, 3).map(([k, ic, label]) => <span key={k} className="rounded-full bg-gray-100 px-2.5 py-0.5 text-[12.5px] font-semibold text-gray-700">{ic} {label}</span>)}</p>}
        <p className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[14px] font-bold">
          {b.phone && (b.branches?.length || 0) <= 1 && <a href={`tel:${b.phone.replace(/[^\d+]/g, "")}`} style={{ color: acc }}><Ic n="phone" size={15} className="mr-1 -translate-y-px" />{b.phone}</a>}
          {b.website && <a href={b.website} target="_blank" rel={spot ? "sponsored noopener" : "nofollow noopener"} style={{ color: acc }}><Ic n="globe" size={15} className="mr-1 -translate-y-px" />Website</a>}
          <a href={bizHref(b)} className="text-gray-700">Details &amp; reviews ›</a>
        </p>
        {compare && (
          <p className="mt-3 flex flex-wrap gap-2 text-[13.5px] font-bold">
            {b.claimed && <a href={`${bizHref(b)}#message`} className="rounded-lg border px-3 py-1.5" style={{ borderColor: acc, color: acc }}><Ic n="message" size={14} className="mr-1.5 -translate-y-px" />Message</a>}
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-300 px-3 py-1.5 text-gray-700 hover:border-gray-900"><input type="checkbox" data-compare value={b.slug} data-name={b.name} className="h-4 w-4" />Compare</label>
          </p>
        )}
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
export function PhotoHero({ photo, ink, acc, crumbs, kicker, title, sub, side }: { photo?: string | null; ink: string; acc: string; crumbs: React.ReactNode; kicker?: string; title: React.ReactNode; sub?: React.ReactNode; side?: React.ReactNode }) {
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
