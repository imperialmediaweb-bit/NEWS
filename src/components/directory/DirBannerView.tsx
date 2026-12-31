import { pic as small } from "@/lib/pic";
import { pickBanner } from "@/lib/dir-banner";
import { catBySlug } from "@/lib/directory-categories";

/** One paid directory banner, picked at random; renders nothing when no one is running. */
export default async function DirBannerView({ site, city, excludeId, excludeCategory, acc = "#b91c1c", variant = "wide", className = "" }:
  { site: string; city?: string; excludeId?: number; excludeCategory?: string; acc?: string; variant?: "wide" | "side"; className?: string }) {
  const b = await pickBanner(site, { city, excludeId, excludeCategory });
  if (!b) return null;
  const cat = catBySlug(b.category);
  const img = b.logo_url || b.photo_url;
  const line = b.line || `${cat?.name ? cat.one.replace(/^./, (c) => c.toUpperCase()) : "Local business"} in ${b.city}`;
  const pic = img
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={small(img, 160)} alt="" className={`${variant === "side" ? "h-14 w-14" : "h-16 w-16"} shrink-0 rounded-xl bg-white object-${b.logo_url ? "contain p-1" : "cover"} ring-1 ring-black/10`} />
    : <span className="pf-display grid h-14 w-14 shrink-0 place-items-center rounded-xl text-[22px] font-black text-white" style={{ background: acc }}>{b.name.charAt(0)}</span>;
  return (
    <a href={`/directory/listing/${b.slug}?utm_source=dir_banner`} data-track="dir_banner" rel="sponsored"
      className={`group relative flex items-center gap-4 overflow-hidden rounded-2xl bg-white p-4 shadow-[0_14px_40px_-24px_rgba(0,0,0,.35)] ring-1 ring-black/5 transition hover:-translate-y-0.5 ${variant === "side" ? "" : "md:p-5"} ${className}`}>
      <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: acc }} />
      {pic}
      <span className="min-w-0 flex-1">
        <span className="block text-[10.5px] font-black uppercase tracking-[.2em] text-gray-400">Sponsored</span>
        <span className={`pf-display block truncate font-black leading-tight text-gray-900 ${variant === "side" ? "text-[18px]" : "text-[20px] md:text-[22px]"}`}>{b.name}</span>
        <span className="mt-0.5 block text-[14px] leading-snug text-gray-600 line-clamp-2">{line}</span>
      </span>
      {variant === "wide" && <span className="hidden shrink-0 rounded-full px-5 py-2.5 text-[14px] font-black text-white sm:block" style={{ background: acc }}>Visit ›</span>}
    </a>
  );
}
