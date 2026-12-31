import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { siteFromHeaders } from "@/lib/topic-page";
import { SpecialPage, Table } from "@/lib/special-page";
import { BUSINESS_GUIDES } from "@/config/business-guides";
import { LocalCost, OfficeFinder, Planner } from "./Planner";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const site = siteFromHeaders(), g = BUSINESS_GUIDES[site.stateAbbr];
  if (!g) return {};
  const url = `https://${site.domain}/business-license`;
  return { title: { absolute: g.title }, description: g.description, alternates: { canonical: url }, openGraph: { title: g.title, description: g.description, url, type: "article" } };
}

const H2 = ({ id, children }: { id: string; children: React.ReactNode }) => <h2 id={id} className="scroll-mt-24 text-[27px] font-black leading-tight md:text-[34px]">{children}</h2>;
const Lead = ({ children }: { children: React.ReactNode }) => <p className="mb-5 mt-2 max-w-[760px] text-[17px] leading-relaxed text-[#3b3f48]">{children}</p>;

export default async function BusinessLicensePage() {
  const site = siteFromHeaders(), g = BUSINESS_GUIDES[site.stateAbbr];
  if (!g) notFound();
  // the IRS form is closed for maintenance until Jan 4, 2027, 6 a.m. Eastern
  const einClosed = Date.now() < Date.parse("2027-01-04T11:00:00Z");
  return (
    <SpecialPage site={site} path="/business-license" h1={g.h1} answer={g.answer} checked={g.checked} source="Official state and local sources"
      faqs={g.faqs} storiesTitle={`New businesses in ${site.state}`} storiesPattern="new (business|restaurant|store|shop)|grand opening|small business|opens (first|new|in)|to open">
      <nav aria-label="On this page" className="-mt-2 mb-12 flex flex-wrap gap-x-6 gap-y-3 text-[16px] font-bold">
        {[["steps", "Your steps"], ["cost", "Local cost"], ["offices", "Offices and phones"], ["compare", "LLC or your own name"], ["dates", "Deadlines"], ["mistakes", "Mistakes that cost money"]].map(([id, l]) => <a key={id} href={`#${id}`} className="underline decoration-2 underline-offset-[6px]" style={{ textDecorationColor: "var(--sp-acc)" }}>{l}</a>)}
      </nav>
      <section><H2 id="steps">What do I need to start a business in {site.state}?</H2><Lead>Answer six questions and get your own list, in the right order, with what each step costs.</Lead>
        {einClosed && <p className="mb-5 max-w-[820px] border-l-4 bg-white px-5 py-3 text-[16px]" style={{ borderColor: "var(--sp-acc)" }}>The IRS online EIN form is closed for maintenance until January 4, 2027, 6 a.m. Eastern. Do the other steps first.</p>}
        <Planner steps={g.steps} state={site.stateAbbr} /></section>
      <section className="mt-16"><H2 id="cost">How much does the local business license cost?</H2><Lead>Every city and county sets its own price. These two publish theirs, so you can work out yours.</Lead><LocalCost places={g.places} /></section>
      <section className="mt-16"><H2 id="offices">Where do I get a business license in {site.state}?</H2><Lead>Inside city limits, ask the city. Outside them, ask the county. In Fulton County, for example, almost every business is licensed by its city.</Lead><OfficeFinder offices={g.offices} />
        <p className="mt-3 text-[14.5px] text-[#4b505b]">Fulton County phone numbers come from the <a href={g.officesSource} target="_blank" rel="noopener" className="underline">county&apos;s own list</a>.</p></section>
      <section className="mt-16"><H2 id="compare">Should I form an LLC or work in my own name?</H2><Lead>Working in your own name is cheaper. An LLC costs more and limits your personal liability. A lawyer or accountant can tell you which fits your case.</Lead><div className="hidden md:block"><Table head={g.compare.head} rows={g.compare.rows} /></div>
        <div className="space-y-4 md:hidden">{g.compare.head.slice(1).map((h, i) => (
          <div key={h} className="bg-white shadow-[0_10px_30px_-18px_rgba(0,0,0,.4)]"><h3 className="px-4 py-3 text-[17px] font-bold text-white" style={{ background: "var(--sp-ink)" }}>{h}</h3>
            <dl className="px-4">{g.compare.rows.map((r) => <div key={r[0]} className="grid grid-cols-2 gap-4 border-b border-black/10 py-2.5 text-[15.5px] last:border-0"><dt>{r[0]}</dt><dd className="font-bold">{r[i + 1]}</dd></div>)}</dl></div>
        ))}</div></section>
      <section className="mt-16"><H2 id="dates">When are the deadlines?</H2><Lead>The first four months of the year decide most of the late fees.</Lead><Table head={["Date", "What is due"]} rows={g.dates} /></section>
      <section className="mt-16"><H2 id="mistakes">Mistakes that cost new owners money</H2>
        <dl className="mt-5 grid gap-x-12 gap-y-7 md:grid-cols-2">{g.mistakes.map(([t, d]) => <div key={t}><dt className="text-[18.5px] font-bold">{t}</dt><dd className="mt-1 text-[16px] leading-relaxed text-[#3b3f48]">{d}</dd></div>)}</dl></section>
      <section className="mt-16 p-6 text-white md:p-9" style={{ background: "var(--sp-ink)" }}>
        <h2 className="text-[27px] font-black leading-tight md:text-[34px]">Open for business? Let {site.state} know</h2>
        <p className="mt-2 max-w-[720px] text-[17px] leading-relaxed text-white/85">List your business free in the {site.name} directory, so local customers can find your phone, hours and services.</p>
        <p className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-4"><a href="/directory/join" className="bg-white px-6 py-3.5 text-[17px] font-bold text-black">Add my business free</a><a href="/grand-opening" className="text-[17px] font-bold underline underline-offset-4">Announce the opening for $39</a></p>
      </section>
      <section className="mt-14"><h2 className="text-[22px] font-black">Official sources</h2><ul className="mt-3 grid gap-x-10 gap-y-2 text-[15.5px] md:grid-cols-2">{g.sources.map(([n, u]) => <li key={u}><a href={u} target="_blank" rel="noopener" className="underline underline-offset-4">{n}</a></li>)}</ul>
        <p className="mt-4 max-w-[820px] text-[15px] text-[#4b505b]">We read each page on {g.checked}. Fees and rules change, so confirm with the office before you pay. This is general information, not legal or tax advice.</p></section>
    </SpecialPage>
  );
}
