"use client";
import { useEffect, useState } from "react";

/** Tick "Compare" on up to 3 business cards; a bar appears with a link to the side-by-side page. */
export default function CompareTray({ acc, ink, what }: { acc: string; ink: string; what: string }) {
  const [picked, setPicked] = useState<Array<{ slug: string; name: string }>>([]);
  useEffect(() => {
    const onChange = (e: Event) => {
      const el = e.target as HTMLInputElement;
      if (!el?.matches?.("input[data-compare]")) return;
      setPicked((cur) => {
        if (!el.checked) return cur.filter((x) => x.slug !== el.value);
        if (cur.length >= 3) { el.checked = false; return cur; }
        return [...cur, { slug: el.value, name: el.dataset.name || el.value }];
      });
    };
    document.addEventListener("change", onChange);
    return () => document.removeEventListener("change", onChange);
  }, []);
  const drop = (slug: string) => { const el = document.querySelector<HTMLInputElement>(`input[data-compare][value="${slug}"]`); if (el) el.checked = false; setPicked((c) => c.filter((x) => x.slug !== slug)); };
  if (!picked.length) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 px-4 py-3 text-white shadow-[0_-10px_30px_rgba(0,0,0,.3)]" style={{ background: ink }} role="region" aria-label="Compare">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-3">
        <b className="pf-display text-[18px]">Compare {picked.length} {what}</b>
        {picked.map((p) => <span key={p.slug} className="flex items-center gap-2 rounded-lg bg-white px-3 py-1.5 text-[13.5px] font-bold text-gray-900">{p.name}<button onClick={() => drop(p.slug)} aria-label={`Remove ${p.name}`} className="text-gray-500 hover:text-gray-900">✕</button></span>)}
        {picked.length < 2 ? <span className="ml-auto text-[13.5px] opacity-80">Pick one more to compare</span>
          : <a href={`/directory/compare?b=${picked.map((p) => p.slug).join(",")}`} className="ml-auto rounded-full px-6 py-2.5 text-[14.5px] font-black" style={{ background: acc }}>Compare now →</a>}
      </div>
    </div>
  );
}
