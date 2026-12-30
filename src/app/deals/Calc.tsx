"use client";

import { useState } from "react";
import { cheapest, usd } from "@/lib/deals/calc";
import type { StateDeals } from "@/lib/deals/types";

/** Tick the places, see the cheapest way in. */
export default function Calc({ calc, links }: { calc: NonNullable<StateDeals["calc"]>; links: Record<string, { href: string; rel: string }> }) {
  const [on, setOn] = useState<number[]>(calc.start);
  const r = cheapest(calc, on), names = (r?.extra || []).map((i) => calc.places[i][0]).join(" and "), go = r?.ticket ? links[r.ticket] : null;
  return (
    <div className="fd-calc">
      <form onSubmit={(e) => e.preventDefault()}><fieldset><legend>{calc.question}</legend>
        {calc.places.map(([name, price], i) => (
          <label key={name}><input type="checkbox" checked={on.includes(i)} onChange={() => setOn((x) => (x.includes(i) ? x.filter((n) => n !== i) : [...x, i]))} />{name}<span>{usd(price)}</span></label>
        ))}
      </fieldset></form>
      <div className="fd-out" aria-live="polite">
        {r ? <>
          <b>Buy {r.buy}: {usd(r.total)}</b>
          <p>{names && `Plus single tickets for ${names}, included in this total. `}{r.saved > 0 ? `You save ${usd(r.saved)} against single tickets at ${usd(r.all)}.` : on.length > 1 ? "A pass would cost more for this list." : "A pass would cost more for one place."}</p>
          {go && <a href={go.href} target="_blank" rel={go.rel} data-track="partner_offer">See {r.buy}</a>}
        </> : <><b>Pick a place</b><p>We will show the cheapest way in.</p></>}
      </div>
    </div>
  );
}
