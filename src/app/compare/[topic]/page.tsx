import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { siteFromHeaders } from "@/lib/topic-page";
import { PRODUCTS } from "@/lib/paid";
import { SpecialPage } from "@/lib/special-page";
import { comparePage, COMPARE_PAGES, CHECKED, LIVE } from "@/config/compare-pages";
import { aState } from "@/lib/seo-text";

/** "How much does X cost / best X": our price next to the alternatives' published prices (see config). */
export const dynamic = "force-dynamic";

function filler() {
  const site = siteFromHeaders();
  const obit = (PRODUCTS.obituary.cents / 100).toFixed(0);
  const f = (s: string) => s.replace(/\ba \{S\}/g, aState(site.state)).replace(/\{S\}/g, site.state).replace(/\{P\}/g, site.name).replace(/\$\{OBIT\}/g, `$${obit}`);
  return { site, f };
}

export async function generateMetadata({ params }: { params: { topic: string } }): Promise<Metadata> {
  const p = comparePage(params.topic);
  if (!p) return { robots: { index: false } };
  const { site, f } = filler();
  return { title: f(p.title), description: f(p.description), alternates: { canonical: `https://${site.domain}/compare/${p.slug}` } };
}

export default function Compare({ params }: { params: { topic: string } }) {
  const p = comparePage(params.topic);
  if (!p) notFound();
  const { site, f } = filler();
  return (
    <SpecialPage
      site={site}
      path={`/compare/${p.slug}`}
      h1={f(p.h1)}
      answer={f(p.answer)}
      storiesTitle={`Recent ${site.state} news`}
      storiesPattern={p.storiesPattern}
      source={`${site.name} · price guide`}
      offer={{ name: f(p.rows[0][0]), cents: PRODUCTS[p.offer.product].cents, audience: p.offer.audience }}
      faqs={p.faqs.map(([q, a]) => [f(q), f(a)] as [string, string])}
    >
      <section>
        <h2 className="text-[24px] font-black">Prices compared</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-[15px]">
            <thead><tr className="border-b-2"><th className="py-2 pr-3">Option</th><th className="py-2 pr-3">Price</th><th className="py-2">What you get</th></tr></thead>
            <tbody>{p.rows.map(([a, b, c], i) => <tr key={a} className={`border-b align-top ${i === 0 ? "bg-amber-50" : ""}`}><td className="py-2 pr-3 font-semibold">{f(a)}</td><td className="py-2 pr-3">{f(b)}</td><td className="py-2">{f(c)}</td></tr>)}</tbody>
          </table>
        </div>
        <p className="mt-3 text-[13.5px] opacity-80">Other services&apos; prices are their published prices or cited guides, checked {CHECKED}. Prices change; check their sites.</p>
        <p className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[16px]">{p.cta.map(([href, label], i) => <a key={href} href={href} className={i === 0 ? "font-black underline" : "underline"}>{f(label)} ›</a>)}</p>
        <nav aria-label="Price guides" className="mt-8 flex flex-wrap gap-x-4 gap-y-2 text-[14.5px]">
          <b>More:</b>
          {COMPARE_PAGES.filter((x) => x.slug !== p.slug && LIVE.includes(x.slug)).map((x) => <a key={x.slug} href={`/compare/${x.slug}`} className="hover:underline">{f(x.h1).replace(/\?$/, "").replace(/ \(2026 prices\)$/, "")}</a>)}
          <a href="/press-release-cost" className="hover:underline">How much a press release costs</a>
        </nav>
      </section>
    </SpecialPage>
  );
}
