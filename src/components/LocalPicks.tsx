import type { SiteConfig } from "@/config/site-config";
import { mockupOf } from "@/config/design-cfg";
import { picksOf } from "@/lib/google-focus";

/** Homepage strip with links to the paper's best local stories; nothing on papers outside the Google test. */
export default async function LocalPicks({ site }: { site: SiteConfig }) {
  const picks = (await picksOf(site.slug)).slice(0, 12);
  if (picks.length < 6) return null;
  const acc = mockupOf(site.slug)?.acc || site.accent || "#b91c1c";
  return (
    <section className="mx-auto mt-12 max-w-[1200px] px-4" aria-label="Local stories worth your time">
      <div className="border-t-4 bg-white p-6 text-[#16181d] md:p-8" style={{ borderColor: acc }}>
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-[24px] font-black leading-tight md:text-[28px]">Local stories worth your time</h2>
          <a href="/local-stories" className="text-[15px] font-bold underline underline-offset-4" style={{ color: acc }}>All local stories by town</a>
        </div>
        <ul className="mt-5 grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
          {picks.map((p) => <li key={p.path} className="border-b border-black/10 pb-3 text-[16px] font-semibold leading-snug"><a href={p.path} className="hover:underline">{p.title}</a></li>)}
        </ul>
      </div>
    </section>
  );
}
