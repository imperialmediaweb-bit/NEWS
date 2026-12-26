import type { Metadata } from "next";
import { sites } from "@/config/sites";
import { siteFromHeaders } from "@/lib/topic-page";
import { agencyFromLink, agencyPlan, agencyArticles } from "@/lib/agency-plans";

/** The agency panel (private link from the welcome email): articles left, new article, every article with its PDFs, settings. */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your account", robots: { index: false, follow: false } };

const ERRORS: Record<string, string> = {
  quota: "No articles left: for a plan the count starts again on the 1st; for a pack, buy a new one. You can still publish on all 49 papers ($149, paid apart).",
  quota2: "Casino, betting and 18+ articles count as 2, and you don't have 2 left.",
  inactive: "This plan is not active. If you think this is a mistake, reply to your welcome email.",
  paper: "Please choose the newspaper.",
  text: "Please give the client's name, a headline (8+ characters) and the article text (a few sentences at least).",
  website: "The website must start with http:// or https://",
  photo: "The photo must be JPG, PNG or WebP, up to 8 MB.",
  same: "You already sent this article. Each article of the plan must be a different release. To publish one article on all 49 papers, choose “All 49 papers”.",
  license: "For casino, betting or 18+ articles, please confirm the operator is licensed in that state.",
  logo: "The logo must be JPG, PNG or WebP, up to 4 MB.",
  pay: "The payment page could not open. Please try again.",
  cancelled: "Payment cancelled; nothing was charged and nothing was published.",
};
const day = (v: string | null) => (v ? new Date(v).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" }) : "");

export default async function AgencyPanel({ searchParams }: { searchParams: Record<string, string | undefined> }) {
  const site = siteFromHeaders();
  const ag = await agencyFromLink(searchParams.a, searchParams.t);
  const box = "mx-auto max-w-5xl px-4 py-10";
  if (!ag) return <main className={box}><h1 className="text-[28px] font-black">Link not valid</h1><p className="mt-3">Please open the link from your welcome email. <a href="/agency-plans" className="underline">See the agency plans</a>.</p></main>;
  const plan = agencyPlan(ag.plan);
  const pack = !!plan?.pack;
  const until = ag.expires_at ? new Date(ag.expires_at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "";
  const quota = plan?.quota || 0;
  const left = Math.max(0, quota - ag.used);
  const articles = await agencyArticles(ag.id);
  const papers = Object.values(sites).sort((x, y) => x.state.localeCompare(y.state));
  const err = searchParams.error === "banned" ? `We don't publish sponsored content about ${searchParams.what || "this subject"}. Nothing was counted.` : ERRORS[searchParams.error || ""];
  const key = `a=${ag.id}&t=${searchParams.t}`;
  const pdf = (q: string) => `/api/agency/pdf?${key}&${q}`;
  const month = new Date().toISOString().slice(0, 7);
  const prev = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() - 1, 15)).toISOString().slice(0, 7);
  const input = "mt-1 block w-full border border-gray-400 bg-white px-3 py-2 text-[15px] font-normal";
  const accent = site.accent || "#b91c1c";
  const status = (s: string, live: boolean) => (live ? ["Live", "bg-green-100 text-green-900"] : s === "paid" ? ["Scheduled", "bg-yellow-100 text-yellow-900"] : s === "published" ? ["Live", "bg-green-100 text-green-900"] : ["Declined", "bg-red-100 text-red-900"]);
  return (
    <main className={box}>
      <div className="flex flex-wrap items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {ag.logo_url && <img src={ag.logo_url} alt="" className="h-12 w-auto" />}
        <div>
          <h1 className="text-[30px] font-black leading-tight">{ag.display_name || ag.agency}</h1>
          <p className="text-[15px] text-gray-700">{plan?.name} · {ag.status === "active" ? (pack ? `valid until ${until}` : ag.term === "year" ? "active, paid for 12 months" : "active, renews monthly") : ag.status === "expired" ? "expired" : ag.status === "past_due" ? "paused: the last payment failed" : "not active"} · {ag.email}</p>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="border-2 border-gray-900 bg-white p-4">
          <p className="text-[13px] font-semibold uppercase text-gray-600">{pack ? (plan?.sponsored ? "Sponsored articles left" : "Press releases left") : "Articles left this month"}</p>
          <p className="mt-1 text-[32px] font-black">{left} <span className="text-[18px] text-gray-500">of {quota}</span></p>
          <div className="mt-2 h-2 bg-gray-200"><div className="h-2" style={{ width: `${quota ? Math.min(100, (ag.used / quota) * 100) : 0}%`, background: accent }} /></div>
          <p className="mt-2 text-[12.5px] text-gray-600">{pack ? `Use them any time until ${until}.` : "Starts again on the 1st. Unused articles don\u2019t carry over."}</p>
        </div>
        <div className="border-2 border-gray-900 bg-white p-4">
          <p className="text-[13px] font-semibold uppercase text-gray-600">Articles sent</p>
          <p className="mt-1 text-[32px] font-black">{articles.length}</p>
          <p className="mt-2 text-[12.5px] text-gray-600">{articles.reduce((n, a) => n + a.placements.filter((p) => p.url).length, 0)} live links in total</p>
        </div>
        <div className="border-2 border-gray-900 bg-white p-4">
          <p className="text-[13px] font-semibold uppercase text-gray-600">Monthly report (PDF, your logo)</p>
          <p className="mt-3 flex flex-col gap-1.5 text-[15px]">
            <a href={pdf(`kind=month&m=${month}`)} className="font-semibold underline">This month ›</a>
            <a href={pdf(`kind=month&m=${prev}`)} className="font-semibold underline">Last month ›</a>
          </p>
        </div>
      </div>

      {searchParams.sent && <p className="mt-6 rounded bg-green-50 p-4 font-semibold text-green-900">Received. It goes live on {searchParams.sent} {searchParams.sent === "all 49 papers" ? "within 24 hours" : "in about 30 minutes"}, and we&apos;ll email you the link.</p>}
      {searchParams.saved && <p className="mt-6 rounded bg-green-50 p-4 font-semibold text-green-900">Settings saved.</p>}
      {err && <p className="mt-6 rounded bg-red-50 p-4 text-red-900">{err}</p>}

      <section className="mt-10" id="new">
        <h2 className="text-[24px] font-black">New article</h2>
        {ag.status !== "active" ? <p className="mt-3">{ag.status === "expired" ? "This pack has expired." : "This plan is not active."} Need more? <a href={pack ? (plan?.sponsored ? "/sponsored-posts#packs" : "/press-release#packs") : "/agency-plans"} className="underline">See the options</a>.</p> : (
          <form method="post" action="/api/agency/submit" encType="multipart/form-data" className="mt-4 space-y-4 border-2 border-gray-900 bg-white p-5">
            <input type="hidden" name="a" value={ag.id} />
            <input type="hidden" name="t" value={searchParams.t} />
            {plan?.network ? (
              <p className="text-[15px]"><input type="hidden" name="scope" value="all50" /><b>All 49 newspapers</b>, the article rewritten for each state, included in your plan ({left} of {quota} left this month).</p>
            ) : (
            <fieldset className="space-y-2 text-[15px]">
              <legend className="text-[14px] font-semibold">Where</legend>
              <label className="flex items-start gap-2"><input type="radio" name="scope" value="one" defaultChecked={left > 0} disabled={left === 0} className="mt-1" /><span><b>One newspaper</b>, from your {pack ? "pack" : "plan"} ({left} left)</span></label>
              <label className="flex items-start gap-2"><input type="radio" name="scope" value="all50" defaultChecked={left === 0} className="mt-1" /><span><b>All 49 newspapers</b>, the same article rewritten for each paper: $149, paid apart, not counted in your {pack ? "pack" : "plan"}</span></label>
            </fieldset>
            )}
            <label className="block text-[14px] font-semibold">Newspaper (for “All 50”, the first one it appears on)
              <select name="paper" required defaultValue={ag.site_slug && sites[ag.site_slug] ? ag.site_slug : site.slug} className={input}>
                {papers.map((p) => <option key={p.slug} value={p.slug}>{p.state}: {p.name}</option>)}
              </select>
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-[14px] font-semibold">Client (company or organization)<input name="client" required maxLength={160} className={input} /></label>
              <label className="block text-[14px] font-semibold">Client website (optional)<input name="website" type="url" placeholder="https://" maxLength={300} className={input} /></label>
            </div>
            <label className="block text-[14px] font-semibold">Headline<input name="title" required minLength={8} maxLength={160} className={input} /></label>
            <label className="block text-[14px] font-semibold">Article text<textarea name="body" required minLength={80} maxLength={12000} rows={14} className={input} /></label>
            <label className="block text-[14px] font-semibold">Photo (optional, JPG/PNG/WebP up to 8 MB)<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" className="mt-1 block text-[14px]" /></label>
            <label className="flex items-start gap-2 text-[14px]"><input type="checkbox" name="licensed" className="mt-1" /><span>Casino, betting or 18+ only: the operator is licensed in this state. These articles count as 2 (and $298 on all 50), and get the line “21+. Gambling problem? Call 1-800-GAMBLER.”</span></label>
            <button className="px-5 py-3 text-[16px] font-black text-white" style={{ background: accent }}>Publish article ›</button>
            <p className="text-[12.5px] text-gray-600">Each article must be a different release. Published as a {plan?.sponsored ? "sponsored article, labelled “Sponsored”" : "press release"}, links marked rel=&quot;sponsored&quot;. Not accepted: cannabis and CBD, vaping, drugs or supplements, crypto offers, payday loans, adult content, weapons, unlicensed gambling. We may decline an article that breaks our rules; it then counts toward your month and is not refunded.</p>
          </form>
        )}
      </section>

      <section className="mt-12">
        <h2 className="text-[24px] font-black">Your articles</h2>
        {!articles.length ? <p className="mt-3 text-gray-700">Nothing yet. Your first article will appear here with its links and PDFs.</p> : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-[14.5px]">
              <thead><tr className="border-b-2 border-gray-900 text-left text-[12.5px] uppercase text-gray-600"><th className="py-2 pr-3">Article</th><th className="pr-3">Where</th><th className="pr-3">Status</th><th className="pr-3">Date</th><th>PDF (your logo)</th></tr></thead>
              <tbody>
                {articles.map((a) => {
                  const live = a.placements.filter((p) => p.url).length;
                  const [label, cls] = status(a.status, a.status === "published" || (a.all50 && live > 0));
                  return (
                    <tr key={a.id} className="border-b border-gray-200 align-top">
                      <td className="py-3 pr-3"><b>{a.url ? <a href={a.url} className="underline">{a.title}</a> : a.title}</b><br /><span className="text-gray-600">{a.client}{a.units === 2 ? " · counts as 2" : ""}</span></td>
                      <td className="py-3 pr-3">{a.all50 ? <>All 49 papers<br /><span className="text-gray-600">{live} of 50 live</span></> : a.paper}</td>
                      <td className="py-3 pr-3"><span className={`px-2 py-0.5 text-[12.5px] font-bold ${cls}`}>{label}</span></td>
                      <td className="py-3 pr-3 whitespace-nowrap">{day(a.published_at || a.created_at)}</td>
                      <td className="py-3 whitespace-nowrap"><a href={pdf(`kind=report&o=${a.id}`)} className="font-semibold underline">Report</a> · <a href={pdf(`kind=article&o=${a.id}`)} className="font-semibold underline">Article</a></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mt-12" id="settings">
        <h2 className="text-[24px] font-black">White label: your name and logo on the PDFs</h2>
        <p className="mt-1 text-[14.5px] text-gray-700">Reports and article PDFs carry your logo and name only, ready to send to your clients.</p>
        <form method="post" action="/api/agency/settings" encType="multipart/form-data" className="mt-4 grid gap-4 border-2 border-gray-900 bg-white p-5 sm:grid-cols-2">
          <input type="hidden" name="a" value={ag.id} />
          <input type="hidden" name="t" value={searchParams.t} />
          <label className="block text-[14px] font-semibold">Name on the PDFs<input name="display_name" defaultValue={ag.display_name || ag.agency} maxLength={80} className={input} /></label>
          <label className="block text-[14px] font-semibold">Logo (PNG, JPG or WebP, up to 4 MB)<input name="logo" type="file" accept="image/jpeg,image/png,image/webp" className="mt-1 block text-[14px]" /></label>
          {ag.logo_url && <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" name="remove_logo" /> Remove the current logo</label>}
          <div className="sm:col-span-2"><button className="px-5 py-2.5 text-[15px] font-black text-white" style={{ background: "#111" }}>Save</button></div>
        </form>
      </section>

      <p className="mt-10 text-[13px] text-gray-600">Keep this page&apos;s link private: it is your key. To cancel the plan, reply to your welcome email.</p>
    </main>
  );
}
