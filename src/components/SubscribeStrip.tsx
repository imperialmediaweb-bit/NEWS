import { AGENCY_PLANS_ON_SALE } from "@/lib/agency-plans";
import { catalog, usd } from "@/lib/catalog";
import { usdYear, yearCents } from "@/lib/yearly";

/** On pages that sell one thing once: the plan for people who need it every month. */
export default function SubscribeStrip({ kind, accent }: { kind: "news" | "owner"; accent: string }) {
  const rows = kind === "news"
    ? AGENCY_PLANS_ON_SALE().map((p) => ({ name: `${p.quota} ${p.quota === 1 ? "article" : "articles"} a month`, sub: "on all 49 state newspapers", cents: p.cents, year: usdYear(p.cents) }))
    : catalog().filter((o) => o.per === "month").map((o) => ({ name: o.name, sub: "", cents: o.cents, year: usd(o.yearCents || yearCents(o.cents)) }));
  return (
    <section className="mt-12 rounded-2xl border-[3px] border-gray-900 bg-white p-5 text-gray-900 md:p-7">
      <h2 className="text-[24px] font-black leading-tight">{kind === "news" ? "Need news every month? Take a plan" : "Want more every month? Take a plan"}</h2>
      <p className="mt-1 text-[16px] text-gray-700">Pay by the month, or pay 9 months and get 12.</p>
      <ul className="mt-4 divide-y divide-gray-200 border-y border-gray-200">
        {rows.map((r) => (
          <li key={r.name} className="flex items-center justify-between gap-4 py-3">
            <span className="text-[16px]"><b>{r.name}</b>{r.sub && <span className="block text-[15px] text-gray-700">{r.sub}</span>}</span>
            <span className="shrink-0 text-right"><b className="text-[20px]">{usd(r.cents)}</b> a month<span className="block text-[15px] text-gray-700">{r.year} a year</span></span>
          </li>
        ))}
      </ul>
      <a href={kind === "news" ? "/agency-plans#plans" : "/directory/for-owners#plans"} className="mt-5 block rounded-xl px-6 py-4 text-center text-[18px] font-black text-white" style={{ background: accent }}>See the plans</a>
    </section>
  );
}
