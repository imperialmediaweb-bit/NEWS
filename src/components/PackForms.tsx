import type { AgencyPlan } from "@/lib/agency-plans";

/** Packs of press releases or sponsored articles, paid once: pick one, name and email, then Stripe. */
export default function PackForms({ packs, noun, accent, paid, error }: { packs: AgencyPlan[]; noun: string; accent: string; paid?: boolean; error?: boolean }) {
  return (
    <section id="packs" className="mt-12 scroll-mt-24">
      <h2 className="text-[24px] font-extrabold">Publish often? Save with a pack</h2>
      <p className="mt-1 text-[15.5px] text-gray-700">Pay once, use the {noun} whenever you like within 12 months, on any of our 49 state news sites. You get your own account: pick the paper, paste the text, and see how many you have left.</p>
      {paid && <p className="mt-4 rounded bg-green-50 p-4 font-semibold text-green-900">Payment received, thank you. We&apos;ve emailed you the link to your account.</p>}
      {error && <p className="mt-4 rounded bg-red-50 p-4 text-red-900">Please give your company name and a valid email.</p>}
      <div className="mt-5 grid gap-5 md:grid-cols-3">
        {packs.map((p) => (
          <form key={p.id} method="post" action="/api/agency/checkout" className="flex flex-col border-2 border-gray-900 bg-white p-5">
            <input type="hidden" name="plan" value={p.id} />
            <b className="text-[18px]">{p.name}{p.popular && <span className="ml-2 bg-gray-900 px-2 py-0.5 align-middle text-[11px] font-black uppercase text-white">Most popular</span>}</b>
            <span className="mt-1 text-[28px] font-black">${(p.cents / 100).toFixed(0)}<span className="text-[14px] font-semibold text-gray-600"> one-time</span></span>
            <ul className="mt-3 flex-1 space-y-1.5 text-[15px]">{p.points.map((x) => <li key={x}>✅ {x}</li>)}</ul>
            <label className="mt-4 text-[13px] font-semibold">Company name<input name="agency" required maxLength={120} className="mt-1 block w-full border border-gray-400 px-3 py-2 text-[15px] font-normal" /></label>
            <label className="mt-2 text-[13px] font-semibold">Email<input name="email" type="email" required maxLength={200} className="mt-1 block w-full border border-gray-400 px-3 py-2 text-[15px] font-normal" /></label>
            <button className="mt-4 px-4 py-3 text-[15px] font-black text-white" style={{ background: accent }}>Buy {p.quota} {noun} ›</button>
          </form>
        ))}
      </div>
      <p className="mt-3 text-[14px] text-gray-600">Secure card payment by Stripe. Every text is checked before it goes live.</p>
    </section>
  );
}
