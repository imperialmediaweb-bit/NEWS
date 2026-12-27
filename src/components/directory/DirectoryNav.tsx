import type { SiteConfig } from "@/config/site-config";
import { topCities } from "@/lib/directory";
import { DIR_CATEGORIES, DIR_GROUPS } from "@/lib/directory-categories";
import { mockupOf } from "@/config/design-cfg";
import "./main-street.css";

/**
 * The business directory's own header on every /directory page (the paper's header is not
 * shown there): its own name, a link back to the paper, towns, categories, coupons, search
 * and the free listing button.
 */
const POPULAR = ["restaurants", "plumbers", "electricians", "lawyers", "dentists", "auto-repair", "hair-salons", "contractors", "real-estate-agents"];

export default async function DirectoryNav({ site, home = false, quote }: { site: SiteConfig; home?: boolean; quote?: string }) {
  const towns = await topCities(site.slug, 24).catch(() => []);
  const m = mockupOf(site.slug);
  const acc = m?.acc || site.accent || "#b91c1c", ink = m?.ink || "#14213d", metal = m?.metal || "#c9a227";
  // always one line on a phone: a long name used to wrap when the web font arrived and pushed the whole page down
  const titleEms = 0.525 * `${site.name} Directory`.length;
  const titleSize = `min(25px, calc((100vw - 34px) / ${titleEms.toFixed(2)}))`;
  const link = "block whitespace-nowrap rounded px-1.5 py-2 hover:bg-white/10 sm:px-2.5";
  return (
    <nav aria-label={`${site.state} Business Directory`} className="relative z-30 text-white" style={{ background: ink, borderBottom: `2px solid ${metal}`, ["--acc" as string]: acc }}>
      <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-4 xl:flex-nowrap">
        <div className="min-w-0 leading-none">
          <a href="/directory" className="pf-display block whitespace-nowrap text-[length:var(--t)] font-black leading-[1.05] md:text-[length:var(--d)]" style={{ ["--t" as string]: titleSize, ["--d" as string]: `min(31px, ${(415 / titleEms).toFixed(1)}px)` }}>{site.name} Directory</a>
          <p className="mt-2 flex items-center gap-2.5 text-[14px]" style={{ color: "#f0dfb6" }}>
            <span aria-hidden className="h-px w-4 sm:w-8" style={{ background: metal }} /><span>by <a href="/" className="font-bold underline-offset-4 hover:underline">{site.name}</a></span><span aria-hidden style={{ color: metal }}>★</span><a href="/" className="font-bold underline underline-offset-4">Read the news</a>
          </p>
        </div>
        <div className="-ml-1.5 flex shrink-0 items-center gap-0 text-[14px] sm:ml-0 sm:gap-1 sm:text-[15px] font-bold">
          {towns.length > 0 && (
            <details className="ms-menu" name="dirmenu">
              <summary className={link}>Towns <span aria-hidden>▾</span></summary>
              <div><p className="grid grid-cols-2 gap-x-4 sm:grid-cols-3">{towns.map((t) => <a key={t.city_slug} href={`/directory/${t.city_slug}`} className="py-1.5 hover:underline">{t.city}</a>)}</p></div>
            </details>
          )}
          <details className="ms-menu" name="dirmenu">
            <summary className={link}>Categories <span aria-hidden>▾</span></summary>
            <div>
              <p className="mb-4 grid grid-cols-2 gap-x-4 border-b pb-3 sm:grid-cols-3">{POPULAR.map((s) => DIR_CATEGORIES.find((c) => c.slug === s)!).map((c) => <a key={c.slug} href={`/directory/category/${c.slug}`} className="py-1.5 hover:underline">{c.name}</a>)}</p>
              <p className="grid grid-cols-2 gap-x-4 sm:grid-cols-3">{DIR_GROUPS.map((g) => <a key={g} href={`/directory#${g.toLowerCase().replace(/[^a-z]+/g, "-")}`} className="py-1.5 hover:underline">{g}</a>)}</p>
            </div>
          </details>
          <a href="/directory/deals" className={link}>Coupons</a>
          <a href="/directory/for-owners" className={`${link} max-sm:hidden`}>For owners</a>
          {quote && <a href={quote} className={`${link} max-sm:hidden`}>Free quotes</a>}
          <a href="/directory/join" className="ml-1 whitespace-nowrap rounded bg-white px-2.5 py-2 hover:bg-amber-50 sm:px-4" style={{ color: ink }}>Add <span className="max-sm:hidden">your </span>business</a>
        </div>
        {!home && (
          <form action="/directory" className="flex w-full overflow-hidden rounded bg-white xl:w-auto xl:min-w-[150px] xl:max-w-[236px] xl:flex-1">
            <input name="q" placeholder="What do you need, and where?" aria-label="What do you need, and where?" className="min-w-0 flex-1 bg-transparent px-4 py-2.5 text-[15px] text-gray-900 placeholder:text-gray-600 focus:outline-none" />
            <button className="px-4 text-[14.5px] font-black text-white" style={{ background: `color-mix(in srgb, ${acc} 78%, #000)` }}>Search</button>
          </form>
        )}
      </div>
    </nav>
  );
}
