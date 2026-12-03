import type { Metadata } from "next";
import { sites } from "@/config/sites";
import { siteFromHeaders } from "@/lib/topic-page";
import { agencyFromLink, agencyPlan } from "@/lib/agency-plans";

/** An agency's private page (link from its welcome email): articles left this month and the form. */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your agency page", robots: { index: false, follow: false } };

const ERRORS: Record<string, string> = {
  quota: "You have used all your articles for this month. Your count starts again on the 1st.",
  inactive: "This plan is not active. If you think this is a mistake, reply to your welcome email.",
  paper: "Please choose the newspaper.",
  text: "Please give the client's name, a headline (8+ characters) and the article text (a few sentences at least).",
  website: "The website must start with http:// or https://",
  photo: "The photo must be JPG, PNG or WebP, up to 8 MB.",
  same: "You already sent this article. Each article of the plan must be a different release. To publish one article on all 50 papers, use All 50 States ($149) below.",
};

export default async function AgencySubmit({ searchParams }: { searchParams: { a?: string; t?: string; sent?: string; error?: string; what?: string } }) {
  const site = siteFromHeaders();
  const ag = await agencyFromLink(searchParams.a, searchParams.t);
  const box = "mx-auto max-w-3xl px-4 py-10";
  if (!ag) return <main className={box}><h1 className="text-[28px] font-black">Link not valid</h1><p className="mt-3">Please open the link from your welcome email. <a href="/agency-plans" className="underline">See the agency plans</a>.</p></main>;
  const plan = agencyPlan(ag.plan);
  const left = Math.max(0, (plan?.quota || 0) - ag.used);
  const papers = Object.values(sites).sort((x, y) => x.state.localeCompare(y.state));
  const err = searchParams.error === "banned" ? `We don't publish sponsored content about ${searchParams.what || "this subject"}. Nothing was counted.` : ERRORS[searchParams.error || ""];
  const input = "mt-1 block w-full border border-gray-400 px-3 py-2 text-[15px] font-normal";
  return (
    <main className={box}>
      <h1 className="text-[30px] font-black">{ag.agency}</h1>
      <p className="mt-1 text-[16px] text-gray-700">{plan?.name} · {ag.status === "active" ? "active" : "not active"}</p>
      <p className="mt-4 border-2 border-gray-900 bg-white p-4 text-[18px]"><b>{left} of {plan?.quota}</b> articles left this month. Unused articles don&apos;t carry over to next month.</p>
      {searchParams.sent && <p className="mt-4 rounded bg-green-50 p-4 font-semibold text-green-900">Received. It goes live on {searchParams.sent} in about 30 minutes, and we&apos;ll email you the link.</p>}
      {err && <p className="mt-4 rounded bg-red-50 p-4 text-red-900">{err}</p>}
      {ag.status === "active" && left > 0 && (
        <form method="post" action="/api/agency/submit" encType="multipart/form-data" className="mt-6 space-y-4">
          <input type="hidden" name="a" value={ag.id} />
          <input type="hidden" name="t" value={searchParams.t} />
          <label className="block text-[14px] font-semibold">Newspaper (one of the 50)
            <select name="paper" required defaultValue={site.slug} className={input}>
              {papers.map((p) => <option key={p.slug} value={p.slug}>{p.state}: {p.name}</option>)}
            </select>
          </label>
          <label className="block text-[14px] font-semibold">Client (company or organization)<input name="client" required maxLength={160} className={input} /></label>
          <label className="block text-[14px] font-semibold">Client website (optional)<input name="website" type="url" placeholder="https://" maxLength={300} className={input} /></label>
          <label className="block text-[14px] font-semibold">Headline<input name="title" required minLength={8} maxLength={160} className={input} /></label>
          <label className="block text-[14px] font-semibold">Article text<textarea name="body" required minLength={80} maxLength={12000} rows={14} className={input} /></label>
          <label className="block text-[14px] font-semibold">Photo (optional, JPG/PNG/WebP up to 8 MB)<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" className="mt-1 block text-[14px]" /></label>
          <button className="px-5 py-3 text-[16px] font-black text-white" style={{ background: site.accent || "#b91c1c" }}>Publish article ›</button>
          <p className="text-[13px] text-gray-600">Published as a press release, labelled, links marked rel=&quot;sponsored&quot;. Each article must be a different release. Not accepted: cannabis and CBD, vaping, drugs or supplements, crypto offers, payday loans, adult content, weapons.</p>
        </form>
      )}
      <a href="/all-50-states" className="mt-8 flex flex-col gap-1 border-2 border-gray-900 bg-white p-5 hover:bg-gray-50 sm:flex-row sm:items-center sm:justify-between">
        <span><b className="block text-[17px]">One article on all 50 state papers</b><span className="text-[14.5px] text-gray-700">The same release on every paper, each version rewritten. Paid separately, not counted in your plan.</span></span>
        <span className="mt-2 shrink-0 bg-gray-900 px-4 py-2.5 text-[14px] font-black text-white sm:mt-0">All 50 states: $149 ›</span>
      </a>
      <p className="mt-6 text-[13px] text-gray-600">We review every article and may decline one that breaks our rules (banned subjects, misleading or unlawful content). A declined article counts toward your monthly total, and the plan is not refunded.</p>
      <p className="mt-8 text-[14px] text-gray-600">Keep this page&apos;s link private: it is your key. To cancel the plan, reply to your welcome email.</p>
    </main>
  );
}
