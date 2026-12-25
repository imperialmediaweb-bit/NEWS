import type { SiteConfig } from "@/config/site-config";
import { topCities } from "@/lib/directory";
import { mockupOf } from "@/config/design-cfg";

/**
 * The business directory's own header and menu on every /directory page
 * (the paper's header is not shown there): its own name, a link back to the paper, the state's main towns, the popular fields,
 * search and the free listing button. Visual only: URLs, structured data and
 * what search engines and AI assistants read are unchanged.
 */
const FIELDS: [string, string, string][] = [
  ["restaurants", "Restaurants", "🍽️"], ["plumbers", "Plumbers", "🔧"], ["electricians", "Electricians", "⚡"],
  ["lawyers", "Lawyers", "⚖️"], ["dentists", "Dentists", "🦷"], ["auto-repair", "Auto Repair", "🚗"],
  ["hair-salons", "Salons", "💇"], ["contractors", "Contractors", "🏗️"], ["real-estate-agents", "Real Estate", "🏡"],
];

export default async function DirectoryNav({ site, home = false, quote }: { site: SiteConfig; home?: boolean; quote?: string }) {
  const towns = await topCities(site.slug, 10).catch(() => []);
  // same colors as the directory pages below it, so menu and page read as one
  const m = mockupOf(site.slug);
  const acc = m?.acc || site.accent || "#b91c1c", ink = m?.ink || "#14213d";
  return (
    <nav aria-label={`${site.state} Business Directory`} className="relative overflow-hidden border-b border-white/10 text-white" style={{ background: ink }}>
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-60" style={{ background: `radial-gradient(900px 260px at 0% 0%, ${acc}40, transparent 60%), linear-gradient(180deg, rgba(0,0,0,.25), rgba(0,0,0,0))` }} />
      <div className="relative mx-auto max-w-7xl px-4 pb-3 pt-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0 leading-none">
            <a href="/directory" className="block font-serif text-[30px] font-black leading-[1.02] tracking-tight md:text-[32px] xl:text-[40px]">
              {site.name} <span className="text-white/90 underline decoration-[3px] underline-offset-[6px]" style={{ textDecorationColor: acc }}>Directory</span>
            </a>
            <p className="mt-3 flex items-center gap-3 text-[14px] text-white/75">
              <span>by <a href="/" className="font-bold text-white hover:underline">{site.name}</a></span>
              <a href="/" className="rounded-full px-3 py-1 text-[13px] font-bold text-white ring-1 ring-white/30 hover:bg-white/10">News</a>
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:flex-row md:w-auto">
            {!home && <form action="/directory" className="flex flex-1 overflow-hidden rounded-full bg-white ring-1 ring-white/20 md:w-[260px] xl:w-[340px]">
              <input name="q" placeholder="Plumber, pizza, dentist…" aria-label="What are you looking for" className="min-w-0 flex-1 bg-transparent px-4 py-2.5 text-[15px] text-gray-900 placeholder:text-gray-500 focus:outline-none" />
              <button className="px-4 text-[14px] font-black uppercase tracking-wider text-white" style={{ background: acc }}>Search</button>
            </form>}
            <div className="flex gap-2">
            {quote && <a href={quote} className="flex-1 shrink-0 whitespace-nowrap rounded-full px-4 py-2.5 sm:flex-none sm:px-5 text-center text-[13px] font-black uppercase tracking-wider text-white ring-1 sm:text-[14px] ring-white/30 hover:bg-white/10" style={{ background: acc }}>Get 3 free quotes</a>}
            <a href="/directory/join" className="flex-1 shrink-0 whitespace-nowrap rounded-full bg-white px-4 py-2.5 text-center text-[13px] sm:flex-none sm:px-5 sm:text-[14px] font-black uppercase tracking-wider text-gray-900 hover:bg-amber-100"><span className="sm:hidden">+ List free</span><span className="hidden sm:inline">+ List your business free</span></a>
            </div>
          </div>
        </div>
        {towns.length > 0 && (
          <div className="mt-4 flex gap-2 overflow-x-auto pb-1 pr-8 text-[14px] [scrollbar-width:none] [mask-image:linear-gradient(to_right,black_94%,transparent)]">
            <span className="shrink-0 py-1.5 pr-1 text-[11px] font-black uppercase tracking-[.2em] text-white/50">Towns</span>
            {towns.map((t) => <a key={t.city_slug} href={`/directory/${t.city_slug}`} className="shrink-0 rounded-full bg-white/10 px-3.5 py-1.5 font-semibold ring-1 ring-white/10 hover:bg-white/20">{t.city}</a>)}
          </div>
        )}
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1 pr-8 text-[14px] [scrollbar-width:none] [mask-image:linear-gradient(to_right,black_94%,transparent)]">
          <span className="shrink-0 py-1.5 pr-1 text-[11px] font-black uppercase tracking-[.2em] text-white/50">Find</span>
          {FIELDS.map(([slug, name, icon]) => <a key={slug} href={`/directory/category/${slug}`} className="shrink-0 rounded-full px-3 py-1.5 font-semibold text-white/90 hover:bg-white/10"><span aria-hidden>{icon} </span>{name}</a>)}
          <a href="/directory/deals" className="shrink-0 rounded-full px-3 py-1.5 font-bold text-amber-300 hover:bg-white/10">🏷️ Deals</a>
          <a href="/directory/for-owners" className="shrink-0 rounded-full px-3 py-1.5 font-semibold text-white/70 hover:bg-white/10">For owners</a>
        </div>
      </div>
    </nav>
  );
}
