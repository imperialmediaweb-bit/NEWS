import DirectoryNav from "@/components/directory/DirectoryNav";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import pool from "@/lib/db";
import { siteFromHeaders } from "@/lib/topic-page";
import { dirSchema, ratingOf, type Business } from "@/lib/directory";
import { catBySlug } from "@/lib/directory-categories";
import { expressScore } from "@/lib/express-score";
import { parseHours, openNow, rangeText } from "@/lib/opening-hours";
import { proSchema, type Profile } from "@/lib/verified-pro";
import { TZ } from "@/config/timezones";
import { mockupOf } from "@/config/design-cfg";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";
import { Crumbs, Stars } from "@/components/directory/parts";
import ProfileFx from "@/components/directory/ProfileFx";

/** Two or three businesses side by side: /directory/compare?b=slug-a,slug-b,slug-c. Only what their listings say. */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Compare local businesses", robots: { index: false, follow: true } };

export default async function Compare({ searchParams }: { searchParams: { b?: string } }) {
  const site = siteFromHeaders();
  const slugs = String(searchParams.b || "").split(",").map((x) => x.trim()).filter((x) => /^[a-z0-9-]+$/.test(x)).slice(0, 3);
  if (slugs.length < 2) notFound();
  await dirSchema(); await proSchema();
  const { rows } = await pool.query<Business & { profile: Profile | null; pro_status: string | null }>(`SELECT * FROM businesses WHERE site_slug = $1 AND slug = ANY($2::text[]) AND status = 'active'`, [site.slug, slugs]);
  const list = slugs.map((s) => rows.find((r) => r.slug === s)).filter(Boolean) as typeof rows;
  if (list.length < 2) notFound();
  const tz = TZ[site.state] || "America/New_York";
  const m = mockupOf(site.slug);
  const ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  const yes = <span className="font-bold text-emerald-700">Yes</span>, dash = <span className="text-gray-400">—</span>;
  const info = list.map((b) => {
    const w = parseHours(b.hours), st = w ? openNow(w, tz) : null, prof = b.pro_status === "active" ? b.profile || {} : {};
    return { b, w, st, prof, score: expressScore(b).total };
  });
  const best = Math.max(...info.map((x) => x.score));
  const rowsDef: Array<[string, (x: (typeof info)[number]) => React.ReactNode]> = [
    ["Express Score", (x) => <span className={`pf-display text-[24px] font-black ${x.score === best ? "" : "text-gray-600"}`} style={x.score === best ? { color: acc } : undefined}>{x.score}<span className="text-[13px] font-normal text-gray-500"> /100</span></span>],
    ["Reader reviews", (x) => <Stars value={ratingOf(x.b)} count={x.b.rating_count} />],
    ["Right now", (x) => (x.st ? <span className={`font-bold ${x.st.open ? "text-emerald-700" : "text-gray-600"}`}>{x.st.label}</span> : dash)],
    ["Saturday", (x) => (x.w ? rangeText(x.w[5]) : dash)],
    ["Sunday", (x) => (x.w ? rangeText(x.w[6]) : dash)],
    ["Phone", (x) => (x.b.phone ? <a href={`tel:${x.b.phone.replace(/[^\d+]/g, "")}`} className="font-bold" style={{ color: acc }}>{x.b.phone}</a> : dash)],
    ["Website", (x) => (x.b.website ? <a href={x.b.website} target="_blank" rel="nofollow noopener" className="underline">Visit</a> : dash)],
    ["Address", (x) => x.b.address || x.b.city],
    ["Owner confirmed", (x) => (x.b.claimed ? yes : dash)],
    ["In business since", (x) => x.prof.founded || dash],
    ["Price range", (x) => x.prof.price_range || dash],
    ["Hourly rate", (x) => x.prof.hourly || dash],
    ["Areas served", (x) => x.prof.areas || dash],
  ];
  // rows where nobody has anything are left out
  const shown = rowsDef.filter(([, fn]) => info.some((x) => fn(x) !== dash));
  const cat = catBySlug(list[0].category);
  return (
    <>
      <ProfileFx />
      <Header site={site} />
      <DirectoryNav site={site} />
      <div style={{ background: ink }} className="text-white"><div className="mx-auto max-w-[1100px] px-4 py-3"><Crumbs domain={site.domain} items={[["Directory", "/directory"], [list[0].city, `/directory/${list[0].city_slug}`], [cat?.name || "Businesses", `/directory/${list[0].city_slug}/${list[0].category}`], ["Compare", "/directory/compare"]]} /></div></div>
      <div className="bg-[#f6f5f1]">
        <main className="mx-auto max-w-[1100px] px-4 py-8">
          <h1 className="pf-display text-[32px] font-black md:text-[44px]" style={{ color: ink }}>Compare {list.length} {(cat?.name || "businesses").toLowerCase()}</h1>
          <p className="mt-1 text-[15px] text-gray-600">Side by side, from what their listings say. The Express Score cannot be bought.</p>
          <div className="mt-6 overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
            <table className="w-full min-w-[620px] text-[15px]">
              <thead>
                <tr>
                  <th className="w-[170px] p-4" />
                  {info.map(({ b }) => <th key={b.id} className="p-4 text-left align-bottom"><a href={`/directory/listing/${b.slug}`} className="pf-display text-[20px] font-black leading-tight hover:underline" style={{ color: ink }}>{b.name}</a><span className="block text-[13px] font-normal text-gray-500">{b.city}</span></th>)}
                </tr>
              </thead>
              <tbody>
                {shown.map(([label, fn]) => (
                  <tr key={label} className="border-t border-gray-100">
                    <th scope="row" className="p-4 text-left text-[13px] font-bold uppercase tracking-wider text-gray-500">{label}</th>
                    {info.map((x) => <td key={x.b.id} className="p-4 align-top">{fn(x)}</td>)}
                  </tr>
                ))}
                <tr className="border-t border-gray-100">
                  <th />
                  {info.map(({ b }) => <td key={b.id} className="p-4"><a href={`/directory/listing/${b.slug}`} className="pf-btn inline-block rounded-full px-5 py-2 text-[14px] font-black text-white" style={{ background: acc }}>View profile ›</a></td>)}
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-5"><a href={`/directory/${list[0].city_slug}/${list[0].category}`} className="font-bold underline">‹ Back to all {(cat?.name || "businesses").toLowerCase()} in {list[0].city}</a></p>
        </main>
      </div>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
