import type { Business } from "@/lib/directory";
import { expressScore } from "@/lib/express-score";
import { badgesFor } from "@/lib/badge-list";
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

// soft, varied tiles for listings without a photo: initials on a colour picked from the name
const TILE = [["#eef2ff", "#3730a3"], ["#ecfdf5", "#065f46"], ["#fff7ed", "#9a3412"], ["#fdf2f8", "#9d174d"], ["#f0f9ff", "#075985"], ["#fefce8", "#854d0e"], ["#f5f3ff", "#5b21b6"], ["#f0fdfa", "#115e59"]];
function initials(name: string) {
  const w = name.replace(/[^A-Za-z0-9 &]/g, " ").split(/\s+/).filter((x) => x && !/^(the|of|and|&|llc|inc|pllc|dds|pc)$/i.test(x));
  return ((w[0]?.[0] || "") + (w[1]?.[0] || "")).toUpperCase() || "•";
}

export function BizCard({ b, acc, showCity = false, tz, compare = false }: { compare?: boolean; b: Business & { locations?: number; branches?: Array<{ slug: string; address: string | null; phone: string | null }> }; acc: string; showCity?: boolean; tz?: string }) {
  const spot = isSpotlight(b);
  const cat = catBySlug(b.category);
  const score = expressScore(b).total;
  const ranked = b.rating_count > 0 || b.claimed; // a score means something only with reviews or a confirmed owner
  const week = tz ? parseHours(b.hours) : null;
  const st = week && tz ? openNow(week, tz) : null;
  const logo = (b as unknown as { logo_url?: string | null }).logo_url;
  const img = b.photo_url || logo;
  const [bg, fg] = TILE[b.name.split("").reduce((a, c) => a + c.charCodeAt(0), 0) % TILE.length];
  const multi = (b.branches?.length || 0) > 1;
  const badges = badgesFor(b as { badges?: string[] | null; claimed?: boolean });
  return (
    <article data-spot data-fx="reveal" className={`group relative flex gap-4 rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,.04),0_8px_24px_-12px_rgba(0,0,0,.12)] transition hover:-translate-y-0.5 hover:shadow-[0_2px_4px_rgba(0,0,0,.05),0_18px_40px_-16px_rgba(0,0,0,.22)] md:gap-5 md:p-5 ${spot ? "ring-2" : "ring-1 ring-black/[.06]"}`} style={spot ? { ["--tw-ring-color" as string]: acc } as React.CSSProperties : undefined}>
      {spot && <span className="absolute -top-3 left-5 rounded-full px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-white shadow" style={{ background: acc }}>Featured · Sponsored</span>}
      <a href={bizHref(b)} className="relative shrink-0" tabIndex={-1} aria-hidden>
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt="" loading="lazy" className={`h-[72px] w-[72px] rounded-2xl md:h-24 md:w-24 ${b.photo_url ? "object-cover" : "bg-white object-contain p-1.5 ring-1 ring-black/5"}`} />
        ) : (
          <span className="grid h-[72px] w-[72px] place-items-center rounded-2xl font-serif text-[26px] font-black tracking-tight md:h-24 md:w-24 md:text-[32px]" style={{ background: bg, color: fg }}>{initials(b.name)}</span>
        )}
        {cat?.icon && <span className="absolute -bottom-1.5 -right-1.5 grid h-7 w-7 place-items-center rounded-full bg-white text-[14px] shadow ring-1 ring-black/5">{cat.icon}</span>}
      </a>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="pf-display text-[19px] font-black leading-snug md:text-[21px]"><a href={bizHref(b)} className="decoration-2 underline-offset-4 hover:underline">{b.name}</a></h3>
            <p className="mt-0.5 truncate text-[13.5px] text-gray-500">{cat?.name}{showCity || !b.address || multi ? ` · ${b.city}` : ""}{b.address && !multi ? ` · ${b.address}` : ""}</p>
          </div>
          {ranked ? (
            <span className="shrink-0 text-center" title="Express Score, 0-100: reviews, complete profile, confirmed owner. It cannot be bought.">
              <span className="block rounded-xl px-2.5 py-1.5 text-[17px] font-black leading-none text-white" style={{ background: score >= 70 ? "#047857" : score >= 50 ? "#1f2937" : "#6b7280" }}>{score}</span>
              <span className="mt-0.5 block text-[10px] font-bold uppercase tracking-wider text-gray-400">score</span>
            </span>
          ) : null}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {b.claimed && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[12px] font-bold text-emerald-800 ring-1 ring-emerald-200">✓ Owner confirmed</span>}
          {st && <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-bold ${st.open ? "bg-emerald-50 text-emerald-800" : "bg-gray-100 text-gray-600"}`}><span className={`h-1.5 w-1.5 rounded-full ${st.open ? "bg-emerald-500" : "bg-gray-400"}`} />{st.label}</span>}
          {b.rating_count > 0 ? <Stars value={ratingOf(b)} count={b.rating_count} /> : <span className="text-[12.5px] text-gray-400">No reviews yet</span>}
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
