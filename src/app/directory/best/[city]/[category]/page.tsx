import DirectoryNav from "@/components/directory/DirectoryNav";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { siteFromHeaders } from "@/lib/topic-page";
import { bizHref, ratingOf, isSpotlight, rank, categoryPhoto } from "@/lib/directory";
import { catBySlug } from "@/lib/directory-categories";
import { mockupOf } from "@/config/design-cfg";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";
import { Crumbs, OsmCredit, Stars, PhotoHero } from "@/components/directory/parts";

/**
 * "Best {category} in {town} ({Month Year})": a ranking computed from data,
 * never paid for: verified reader reviews (weighted so one 5-star review
 * doesn't beat ten 4-star ones), then how complete and current the listing
 * is (hours, phone, website, description, claimed by the owner). Spotlight
 * does NOT change the order here; the method is printed on the page.
 */
export const dynamic = "force-dynamic";

const month = () => new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" });

export async function generateMetadata({ params }: { params: { city: string; category: string } }): Promise<Metadata> {
  const site = siteFromHeaders();
  const cat = catBySlug(params.category);
  if (!cat) return {};
  const list = await rank(site.slug, params.city, params.category);
  const town = list[0]?.city;
  if (!town) return { robots: { index: false } };
  // "best" only where readers have actually reviewed: 3+ reviewed businesses; otherwise an honest title and out of Google
  const real = list.filter((b) => b.rating_count > 0).length >= 3;
  return {
    title: real ? `Best ${cat.name} in ${town}, ${site.stateAbbr} (${month()}): Top ${list.length}` : `${cat.name} in ${town}, ${site.stateAbbr}: ${list.length} Listed, Phone & Hours`,
    description: real
      ? `The top ${list.length} ${cat.name.toLowerCase()} in ${town}, ${site.state}, ranked by verified reader reviews and complete, current listings. Phone numbers, hours and addresses. Updated ${month()}.`
      : `${list.length} ${cat.name.toLowerCase()} in ${town}, ${site.state}, ordered by how complete and current their listings are. Phone numbers, hours and addresses. Updated ${month()}.`,
    alternates: { canonical: `https://${site.domain}/directory/best/${params.city}/${params.category}` },
    robots: list.length >= 5 && real ? undefined : { index: false, follow: true },
  };
}

export default async function Best({ params }: { params: { city: string; category: string } }) {
  const site = siteFromHeaders();
  const cat = catBySlug(params.category);
  if (!cat) notFound();
  const [list, photo] = await Promise.all([rank(site.slug, params.city, params.category), categoryPhoto(params.category).catch(() => null)]);
  if (!list.length) notFound();
  const town = list[0].city;
  const m = mockupOf(site.slug);
  const ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  const url = `https://${site.domain}/directory/best/${params.city}/${params.category}`;
  const ld = { "@context": "https://schema.org", "@type": "ItemList", name: `${cat.name} in ${town}, ${site.state}`, itemListOrder: "https://schema.org/ItemListOrderDescending", numberOfItems: list.length, url,
    itemListElement: list.map((b, i) => ({ "@type": "ListItem", position: i + 1, url: `https://${site.domain}${bizHref(b)}`, name: b.name })) };
  // a direct answer, the sentence AI assistants and search snippets quote
  const top3 = list.slice(0, 3).map((b) => b.name);
  const real = list.filter((b) => b.rating_count > 0).length >= 3;
  const answer = !real
    ? `No ${cat.name.toLowerCase()} in ${town} has enough reader reviews yet for a review ranking. This list orders the ${list.length} listed in the ${site.name} Business Guide by how complete and current their listings are: phone, hours, website and a confirmed owner. Nobody can pay to be on this list.`
    : `According to the ${site.name} Business Guide (${month()}), the top-rated ${cat.name.toLowerCase()} in ${town}, ${site.state} are ${top3.length > 1 ? `${top3.slice(0, -1).join(", ")} and ${top3[top3.length - 1]}` : top3[0]}, ranked by the Express Score: verified reader reviews, a complete profile and a confirmed owner. Nobody can pay to be on this list.`;
  const faq = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [
    { "@type": "Question", name: real ? `What are the best ${cat.name.toLowerCase()} in ${town}, ${site.state}?` : `Which ${cat.name.toLowerCase()} are in ${town}, ${site.state}?`, acceptedAnswer: { "@type": "Answer", text: answer } },
    { "@type": "Question", name: `How is this ${town} ranking made?`, acceptedAnswer: { "@type": "Answer", text: `Every business gets an Express Score from 0 to 100: verified reader reviews up to 55 points, a complete profile up to 30 and a confirmed owner 15. Payment never changes the score; sponsored places are labelled.` } },
    { "@type": "Question", name: `How do I get quotes from ${cat.name.toLowerCase()} in ${town}?`, acceptedAnswer: { "@type": "Answer", text: `Describe the job once on the ${cat.name} in ${town} page of ${site.name}; up to 3 local ${cat.name.toLowerCase()} receive it and contact you, free.` } },
  ] };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([ld, faq]) }} />
      <Header site={site} />
      <DirectoryNav site={site} />
      <PhotoHero photo={photo?.url} ink={ink} acc={acc} kicker={real ? `${month()} ranking` : `Updated ${month()}`}
        crumbs={<Crumbs domain={site.domain} items={[["Directory", "/directory"], [town, `/directory/${params.city}`], [cat.name, `/directory/${params.city}/${cat.slug}`], ["Best", `/directory/best/${params.city}/${cat.slug}`]]} />}
        title={real ? <>The {list.length} best {cat.name.toLowerCase()} in {town}</> : <>{list.length} {cat.name.toLowerCase()} in {town}</>}
        sub={<p>{real ? "Ranked by the Express Score: verified reader reviews, a complete profile and a confirmed owner." : "Not enough reader reviews yet: ordered by how complete and current each listing is."} Nobody can pay to be on this list.</p>} />
      <div className="bg-[#f6f5f1]">
      <main className="mx-auto max-w-[1000px] px-4 py-9">
        <p className="mb-6 rounded-2xl bg-white p-4 text-[16px] leading-relaxed text-gray-800 shadow-sm ring-1 ring-black/5"><b>Short answer:</b> {answer}</p>
        <ol className="space-y-4">
          {list.map((b, i) => (
            <li key={b.id} className={`best-row flex gap-4 rounded-3xl bg-white p-4 shadow-[0_10px_30px_-18px_rgba(0,0,0,.35)] md:p-5 ${i === 0 ? "ring-2 ring-amber-300" : "ring-1 ring-black/5"}`}>
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full text-[20px] font-black text-white shadow-md" style={{ background: i < 3 ? ["linear-gradient(145deg,#d4af37,#b08d1f)", "linear-gradient(145deg,#c0c4cc,#8f949c)", "linear-gradient(145deg,#c98b4f,#9a6233)"][i] : ink }}>{i + 1}</span>
              <div className="min-w-0 flex-1">
                <h2 className="text-[20px] font-extrabold leading-snug"><a href={bizHref(b)} className="hover:underline">{b.name}</a>{isSpotlight(b) && <span className="ml-2 align-middle text-[11px] font-black uppercase tracking-wider" style={{ color: acc }}>Featured</span>}</h2>
                <p className="text-[13.5px] text-gray-500">{[b.address, b.city].filter(Boolean).join(", ")}</p>
                <div className="mt-1"><Stars value={ratingOf(b)} count={b.rating_count} /></div>
                {b.description && <p className="mt-1.5 line-clamp-2 text-[14.5px] text-gray-700">{b.description}</p>}
                {(b.rating_count > 0 || b.claimed) && <div className="mt-2 flex flex-wrap items-center gap-2 text-[12.5px]">
                  <span className="rounded bg-gray-900 px-2 py-0.5 font-black text-white" title="Express Score, 0-100">Express Score {b.express.total}</span>
                  {b.express.parts.map((p) => <span key={p.label} className="rounded border border-gray-300 px-2 py-0.5 text-gray-600">{p.label}: {p.points}/{p.max}</span>)}
                </div>}
                <p className="mt-2 flex flex-wrap gap-4 text-[14px] font-bold">
                  {b.phone && <a href={`tel:${b.phone.replace(/[^\d+]/g, "")}`} style={{ color: acc }}>☎ {b.phone}</a>}
                  <a href={bizHref(b)} className="text-gray-700">Hours, map &amp; reviews ›</a>
                </p>
              </div>
            </li>
          ))}
        </ol>
        <section className="mt-10 bg-white p-5 shadow-sm">
          <h2 className="text-[18px] font-black">How we rank</h2>
          <p className="mt-2 text-[15px] text-gray-700">Each business gets a score from verified reader reviews (weighted, so a single 5-star review doesn&apos;t outrank many good ones) plus points for a complete, current listing: opening hours, phone, website, a description and a verified owner. Paid placement does not change this ranking. The list updates every time a review is published. Own one of these businesses? <a href="/directory/join" className="font-bold underline">Claim your listing free</a> and ask your customers for honest reviews.</p>
        </section>
        <p className="mt-6"><a href={`/directory/${params.city}/${cat.slug}`} className="font-bold underline">All {cat.name.toLowerCase()} in {town} ›</a></p>
        <OsmCredit />
      </main>
      <style dangerouslySetInnerHTML={{ __html: `.best-row{transition:transform .2s ease,box-shadow .2s ease}.best-row:hover{transform:translateX(4px);box-shadow:0 14px 30px -18px rgba(0,0,0,.45)}` }} />
      </div>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
