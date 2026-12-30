"use client";

import { burst } from "@/components/deals/Motion";
import { useEffect, useState } from "react";
import type { Question } from "@/lib/deals/game";
import { Countdown, Streak } from "@/components/deals/Fx";

type Saved = { date: string; got: boolean[]; streak: number };
const KEY = "worth-it";
const prev = (d: string) => new Date(Date.parse(`${d}T12:00:00Z`) - 86400000).toISOString().slice(0, 10);

/** Five questions a day; the score and the days in a row stay in the reader's browser. */
export default function Game({ qs, date, paper, url, tz }: { qs: Question[]; date: string; paper: string; url: string; tz: string }) {
  const [i, setI] = useState(0), [got, setGot] = useState<boolean[]>([]), [last, setLast] = useState<number | null>(null), [streak, setStreak] = useState(0), [note, setNote] = useState("");
  useEffect(() => {
    try { const s = JSON.parse(localStorage.getItem(KEY) || "null") as Saved | null; if (s?.date === date) { setGot(s.got); setI(qs.length); setStreak(s.streak); } else if (s?.date === prev(date)) setStreak(s.streak); } catch { /* a blocked storage only loses the streak */ }
  }, [date, qs.length]);
  const answer = (k: number) => {
    if (last !== null) return;
    setLast(k); setGot([...got, k === qs[i].right]);
  };
  const next = () => {
    setLast(null); setI(i + 1);
    if (i + 1 < qs.length) return;
    let n = 1;
    try { const s = JSON.parse(localStorage.getItem(KEY) || "null") as Saved | null; if (s?.date === prev(date)) n = s.streak + 1; localStorage.setItem(KEY, JSON.stringify({ date, got, streak: n })); } catch { /* same */ }
    setStreak(n); if (got.filter(Boolean).length > 2) burst(document.querySelector(".wi-stage"));
  };
  const score = got.filter(Boolean).length;
  const share = async () => {
    const text = `Worth it? ${paper}: ${score} of ${qs.length}\n${got.map((x) => (x ? "🟩" : "🟥")).join("")}\nCan you beat it?`;
    try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(`${text}\n${url}`); setNote("Copied. Paste it in a message."); } } catch { /* closed by the reader */ }
  };
  const q = qs[i];
  return (
    <><div className="wi-game wi-stage">
      <ol className="wi-dots" aria-label={`Question ${Math.min(i + 1, qs.length)} of ${qs.length}`}>{qs.map((_, k) => <li key={k} className={got[k] === undefined ? (k === i ? "now" : "") : got[k] ? "yes" : "no"} />)}</ol>
      {q ? <>
        <p className="wi-kind">{q.kind}</p>
        <h3>{q.q}</h3>
        <div className={`wi-scale ${last === null ? "" : q.right ? "l" : "r"}`}><div className="beam" aria-hidden="true" /><div className="post" aria-hidden="true" />{q.a.map((a, k) => <div key={k} className="pan"><i aria-hidden="true" /><button key={a} type="button" onClick={() => answer(k)} disabled={last !== null} className={last === null ? "" : k === q.right ? "yes" : k === last ? "no" : "off"}>{a}</button><u aria-hidden="true" /></div>)}</div>
        <div aria-live="polite">{last !== null && <div className="wi-why"><p><b>{last === q.right ? "Right." : "Not this one."}</b> {q.why}</p><button type="button" className="wi-btn" onClick={next}>{i + 1 < qs.length ? "Next question" : "See my score"}</button></div>}</div>
      </> : <div className="wi-end">
        <h3>{score} of {qs.length} today</h3>
        <p>Five new questions in</p><Countdown tz={tz} />
        <button type="button" className="wi-btn" onClick={share}>Challenge a friend</button><span role="status">{note}</span>
      </div>}
    </div>
    <Streak n={streak} today={i >= qs.length} /></>
  );
}
