import { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getSiteByDomain, getActiveSite } from "@/config/sites";
import { mockupOf } from "@/config/design-cfg";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { GOOGLE_FOCUS, picksOf, type Pick } from "@/lib/google-focus";

/** The paper's best local stories, town by town (papers of the Google test only). */
export const dynamic = "force-dynamic";

const siteNow = () => getSiteByDomain(headers().get("host") || "") || getActiveSite();
const cap = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());

export function generateMetadata(): Metadata {
  const site = siteNow();
  if (!GOOGLE_FOCUS.has(site.slug)) return { robots: { index: false } };
  const title = `${site.state} Local News by Town`;
  const description = `Local stories from towns across ${site.state}, chosen from the last four months of ${site.name}.`;
  const url = `https://${site.domain}/local-stories`;
  return { title, description, alternates: { canonical: url }, openGraph: { type: "website", title, description, url, siteName: site.name } };
}

export default async function LocalStories() {
  const site = siteNow();
  const picks = await picksOf(site.slug, true);
  if (!picks.length) notFound();
  const m = mockupOf(site.slug);
  const acc = m?.acc || site.accent || "#b91c1c", ink = m?.ink || "#14213d";
  const towns = new Map<string, Pick[]>();
  const state: Pick[] = [];
  for (const p of picks) {
    if (!p.place) { state.push(p); continue; }
    const k = cap(p.place);
    towns.set(k, [...(towns.get(k) || []), p]);
  }
  // a town with a single story goes with the rest of the state
  for (const [t, l] of Array.from(towns)) if (l.length < 2) { state.push(...l); towns.delete(t); }
  const groups = Array.from(towns).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  if (state.length) groups.push([`Around ${site.state}`, state]);
  const id = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const day = (d: string) => new Date(d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  return (
    <>
      <Header site={site} />
      <main className="bg-[#f5f4f0] text-[#16181d]">
        <div className="mx-auto max-w-[1100px] px-4 py-10 md:py-14">
          <h1 className="text-[34px] font-black leading-tight md:text-[52px]" style={{ color: ink }}>{site.state} local news by town</h1>
          <p className="mt-3 max-w-[70ch] text-[18px] leading-relaxed">{picks.length} local stories published by {site.name} in the last four months, grouped by the town they are about.</p>
          <nav aria-label="Towns" className="mt-6 flex flex-wrap gap-x-4 gap-y-2 text-[16px]">
            {groups.map(([t]) => <a key={t} href={`#${id(t)}`} className="font-bold underline underline-offset-4" style={{ color: acc }}>{t}</a>)}
          </nav>
          {groups.map(([t, l]) => (
            <section key={t} id={id(t)} className="mt-10 border-t-4 bg-white p-6 md:p-8" style={{ borderColor: acc }}>
              <h2 className="text-[26px] font-black">{t}</h2>
              <ul className="mt-4 grid gap-x-10 gap-y-4 md:grid-cols-2">
                {l.map((p) => (
                  <li key={p.path} className="border-b border-black/10 pb-4">
                    <a href={p.path} className="text-[17px] font-bold leading-snug hover:underline">{p.title}</a>
                    <span className="mt-1 block text-[14px] text-gray-600">{day(p.published_at)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </main>
      <Footer site={site} about={`${site.name} covers local news across ${site.state}.`} />
    </>
  );
}
