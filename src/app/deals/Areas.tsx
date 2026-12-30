"use client";

import { useState } from "react";

/** Area buttons over a ranked list. The whole list is in the page; a button only hides what does not match (classes a0…a7). */
export default function Areas({ all, areas, children }: { all: string; areas: string[]; children: React.ReactNode }) {
  const [pick, setPick] = useState(-1);
  return (
    <div data-area={pick < 0 ? undefined : pick} className="fd-ranked">
      <div className="fd-areas" role="group" aria-label="Area">
        {[all, ...areas].map((a, i) => <button key={a} type="button" aria-pressed={pick === i - 1} onClick={() => setPick(i - 1)}>{a}</button>)}
      </div>
      {children}
    </div>
  );
}
