"use client";
import { useEffect, useRef, type ReactNode } from "react";

/** One big row in the owner dashboard; everything about it stays folded until it is tapped (or linked to with #id). */
export default function Drawer({ icon, title, children }: { icon: string; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const go = () => {
      const el = location.hash.length > 1 ? document.getElementById(location.hash.slice(1)) : null;
      if (el && ref.current?.contains(el)) { ref.current.open = true; el.scrollIntoView(); }
    };
    go();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, []);
  return (
    <details ref={ref} className="group rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
      <summary className="flex cursor-pointer list-none items-center gap-4 px-5 py-3.5 text-[18px] font-black text-gray-900 [&::-webkit-details-marker]:hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/email/${icon}.png`} alt="" width={44} height={44} className="shrink-0" />
        <span className="min-w-0 flex-1">{title}</span>
        <span aria-hidden className="text-[24px] font-normal text-gray-500 transition group-open:rotate-45">+</span>
      </summary>
      <div className="space-y-4 bg-[#f6f5f1] px-3 py-4 md:px-5">{children}</div>
    </details>
  );
}
