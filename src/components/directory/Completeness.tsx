/**
 * "Your page is X% complete": the steps that make a listing stronger, done ones ticked, the next one
 * highlighted. Honest steps only (each one really changes the page); the last is the paid Spotlight.
 */
export type Step = { label: string; done: boolean; href: string; paid?: string };

export default function Completeness({ steps, acc, ink }: { steps: Step[]; acc: string; ink: string }) {
  const done = steps.filter((s) => s.done).length;
  const pct = Math.round((done / steps.length) * 100);
  const next = steps.find((s) => !s.done);
  return (
    <div className="mt-5 rounded-3xl bg-white p-5 shadow-[0_20px_50px_-30px_rgba(0,0,0,.3)] ring-1 ring-black/5 md:p-7">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="pf-display mt-1 text-[26px] font-black leading-none" style={{ color: ink }}>{pct === 100 ? "Complete. Well done!" : `Your page is ${pct}% complete`}</p>
        </div>
        <p className="pf-display text-[40px] font-black leading-none" style={{ color: acc }}>{pct}%</p>
      </div>
      <div className="mt-4 h-3.5 overflow-hidden rounded-full bg-gray-100">
        <div className="h-full rounded-full transition-all" style={{ width: `${Math.max(pct, 4)}%`, background: `linear-gradient(90deg, ${acc}, ${ink})` }} />
      </div>
      {next && <p className="mt-3 text-[15px] text-gray-700">Next step: <a href={next.href} className="font-black underline underline-offset-4" style={{ color: acc }}>{next.label} ›</a>{next.paid ? <span className="text-gray-500"> ({next.paid})</span> : null}</p>}
      <details className="mt-3">
      <summary className="cursor-pointer text-[14.5px] font-bold text-gray-700">All steps, {done} of {steps.length} done</summary>
      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {steps.map((s) => (
          <li key={s.label}>
            <a href={s.href} className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[14.5px] transition hover:bg-gray-50 ${s.done ? "text-gray-500" : "font-bold text-gray-900"}`}>
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-[13px] font-black text-white" style={{ background: s.done ? "#16a34a" : "#d1d5db" }}>{s.done ? "✓" : ""}</span>
              <span className={s.done ? "line-through decoration-gray-300" : ""}>{s.label}</span>
              {s.paid && !s.done && <span className="ml-auto rounded-full px-2 py-0.5 text-[11.5px] font-black text-white" style={{ background: acc }}>{s.paid}</span>}
            </a>
          </li>
        ))}
      </ul>
      </details>
    </div>
  );
}
