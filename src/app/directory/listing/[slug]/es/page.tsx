import DirectoryNav from "@/components/directory/DirectoryNav";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { siteFromHeaders } from "@/lib/topic-page";
import { getBusiness, reviewsOf, bizHref } from "@/lib/directory";
import { catBySlug } from "@/lib/directory-categories";
import { parseHours, openNow, rangeText } from "@/lib/opening-hours";
import { TZ } from "@/config/timezones";
import { mockupOf } from "@/config/design-cfg";
import { mdStrip } from "@/lib/markdown-lite";
import { esOn, spanishOf, DIAS, rangoEs } from "@/lib/spanish";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";
import { Stars } from "@/components/directory/parts";
import Ic from "@/components/directory/Ic";

/** The Spanish version of a business profile, for papers in states with many Spanish speakers. */
export const dynamic = "force-dynamic";

async function load(slug: string) {
  const site = siteFromHeaders();
  if (!esOn(site.stateAbbr)) return null;
  const b = await getBusiness(site.slug, slug);
  if (!b || b.status !== "active") return null;
  const about = mdStrip(b.description || (b as { auto_summary?: string | null }).auto_summary || "");
  const cat = catBySlug(b.category);
  const es = await spanishOf(b.id, about, cat?.name || b.category).catch(() => null);
  return { site, b, cat, about, es };
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const d = await load(params.slug);
  if (!d) return { robots: { index: false } };
  const { site, b, es, about } = d;
  const en = `https://${site.domain}${bizHref(b)}`;
  return {
    title: `${b.name}: ${es?.trade || "Negocio"} en ${b.city}, ${site.stateAbbr} · Horario, teléfono y reseñas`,
    description: `${b.name} en ${b.city}, ${site.state}${b.address ? `, ${b.address}` : ""}. ${b.phone ? `Teléfono ${b.phone}. ` : ""}Horario, mapa, cómo llegar y reseñas de lectores.`,
    alternates: { canonical: `${en}/es`, languages: { en, es: `${en}/es` } },
    // only profiles with real text in Spanish are offered to search engines
    robots: es && about && (es.about || "").length > 40 ? undefined : { index: false, follow: true },
  };
}

export default async function EsPage({ params }: { params: { slug: string } }) {
  const d = await load(params.slug);
  if (!d) notFound();
  const { site, b, es } = d;
  const m = mockupOf(site.slug);
  const acc = m?.acc || "#b91c1c", ink = m?.ink || "#14213d";
  const content = generateContent(site);
  const tz = TZ[site.state] || "America/New_York";
  const week = parseHours(b.hours);
  const st = week ? openNow(week, tz) : null;
  const reviews = (await reviewsOf(b.id)).slice(0, 5);
  const rating = b.rating_count ? b.rating_sum / b.rating_count : 0;
  const en = bizHref(b);
  const addr = [b.address, b.city, site.stateAbbr, b.zip].filter(Boolean).join(", ");
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${b.name}, ${addr}`)}`;
  const ld = {
    "@context": "https://schema.org", "@type": "LocalBusiness", name: b.name, inLanguage: "es",
    address: { "@type": "PostalAddress", streetAddress: b.address || undefined, addressLocality: b.city, addressRegion: site.stateAbbr, postalCode: b.zip || undefined, addressCountry: "US" },
    telephone: b.phone || undefined, url: `https://${site.domain}${en}/es`, description: es?.about || undefined,
    aggregateRating: b.rating_count ? { "@type": "AggregateRating", ratingValue: rating.toFixed(1), reviewCount: b.rating_count } : undefined,
  };
  return (
    <div lang="es" className="min-h-screen bg-[#f6f5f2]">
      <Header site={site} />
      <DirectoryNav site={site} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <main className="mx-auto max-w-[860px] px-4 py-8">
        <p className="text-[14px]"><a href={en} className="font-bold underline" hrefLang="en">🇺🇸 Read in English</a></p>
        <section className="mt-3 rounded-2xl bg-white p-6 shadow-sm">
          <h1 className="text-[32px] font-black leading-tight md:text-[40px]" style={{ color: ink }}>{b.name}</h1>
          <p className="mt-2 text-[16px] text-gray-700">{es?.trade || d.cat?.name} · <Ic n="pin" size={15} className="-translate-y-px" /> {b.city}, {site.stateAbbr}</p>
          {b.rating_count > 0 && <div className="mt-2"><Stars value={rating} count={b.rating_count} size={20} /></div>}
          {st && <p className={`mt-2 text-[15px] font-bold ${st.open ? "text-emerald-700" : "text-gray-600"}`}>{st.open ? "Abierto ahora" : "Cerrado ahora"}</p>}
          {es?.about && <p className="mt-4 whitespace-pre-line text-[16.5px] leading-relaxed text-gray-800">{es.about}</p>}
          {es?.about && <p className="mt-1 text-[12px] text-gray-500">Traducción automática de la descripción original en inglés.</p>}
          {b.phone && <a href={`tel:${b.phone.replace(/[^\d+]/g, "")}`} className="mt-5 block rounded-lg py-3 text-center text-[17px] font-black text-white" style={{ background: acc }}><Ic n="phone" className="mr-2" />Llamar al {b.phone}</a>}
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <a href={mapUrl} target="_blank" rel="noopener nofollow" className="rounded-lg border border-gray-300 py-2 text-center text-[14px] font-bold">Cómo llegar</a>
            {b.website && <a href={b.website} target="_blank" rel="nofollow noopener" className="rounded-lg border border-gray-300 py-2 text-center text-[14px] font-bold">Sitio web</a>}
            <a href={`${en}#review`} className="rounded-lg border border-gray-300 py-2 text-center text-[14px] font-bold">Escribir una reseña</a>
          </div>
        </section>
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <section className="rounded-2xl bg-white p-5 shadow-sm">
            <h2 className="text-[20px] font-black" style={{ color: ink }}>Horario</h2>
            {week ? <table className="mt-2 w-full text-[14.5px]"><tbody>{DIAS.map((dname, i) => <tr key={dname} className={st?.today === i ? "font-bold" : ""}><td className="py-1 pr-3">{dname}</td><td className="py-1 text-right">{rangoEs(rangeText(week[i]))}</td></tr>)}</tbody></table>
              : <p className="mt-2 text-[14.5px] text-gray-600">{b.hours || "Horario no publicado. Llame para confirmar."}</p>}
          </section>
          <section className="rounded-2xl bg-white p-5 shadow-sm">
            <h2 className="text-[20px] font-black" style={{ color: ink }}>Dirección</h2>
            <p className="mt-2 text-[15px]">{addr}</p>
            {b.phone && <p className="mt-2 text-[15px]">Teléfono: <a href={`tel:${b.phone.replace(/[^\d+]/g, "")}`} className="font-bold underline">{b.phone}</a></p>}
          </section>
        </div>
        {reviews.length > 0 && (
          <section className="mt-6 rounded-2xl bg-white p-5 shadow-sm">
            <h2 className="text-[20px] font-black" style={{ color: ink }}>Reseñas de lectores <span className="text-[13px] font-normal text-gray-500">(en el idioma original)</span></h2>
            {reviews.map((r) => <blockquote key={r.id} lang="en" className="mt-3 border-t border-gray-100 pt-3"><p className="text-amber-500">{"★".repeat(r.rating)}</p><p className="text-[15px] text-gray-800">“{r.body}”</p><footer className="text-[13px] font-bold text-gray-500">{r.name}</footer></blockquote>)}
            <a href={`${en}#reviews`} className="mt-3 inline-block text-[14px] font-bold underline" hrefLang="en">Ver todas las reseñas</a>
          </section>
        )}
        <p className="mt-6 text-[13px] text-gray-500">Guía de negocios de {site.name}. ¿Es su negocio? <a href={`/directory/join?b=${b.slug}`} className="underline">Reclámelo gratis</a>.</p>
      </main>
      <Footer site={site} about={content.footerAbout} />
    </div>
  );
}
