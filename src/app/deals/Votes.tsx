"use client";

import { useState } from "react";

/** Did the code work? One vote a visitor; the count is of the last 30 days. */
export default function Votes({ id, worked, failed, last }: { id: string; worked: number; failed: number; last: string | null }) {
  const [v, setV] = useState<boolean | null>(null), [n, setN] = useState([worked, failed]);
  const send = (ok: boolean) => {
    if (v !== null) return;
    setV(ok); setN(ok ? [n[0] + 1, n[1]] : [n[0], n[1] + 1]);
    fetch("/api/partner-offers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "vote", id, worked: ok }) }).catch(() => {});
  };
  return (
    <div className="fd-votes">
      {n[0] + n[1] > 0 && <p>Worked for {n[0]} of {n[0] + n[1]} readers{v ? ", last time today" : last ? `, last time ${last}` : ""}.</p>}
      {v === null ? <><span>Did it work?</span><button type="button" onClick={() => send(true)}>It worked</button><button type="button" onClick={() => send(false)}>It did not</button></> : <span role="status">Thank you. Your answer helps the next reader.</span>}
    </div>
  );
}
