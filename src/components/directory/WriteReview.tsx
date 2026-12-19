"use client";

import { useEffect, useState } from "react";

/**
 * The review form behind a "Write a review" button: closed by default, opened by the button,
 * by any link to #review, or by a star picked elsewhere (?rate=N).
 */
export default function WriteReview({ acc, children }: { acc: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const check = () => {
      if (location.hash === "#review" || new URLSearchParams(location.search).get("rate")) {
        setOpen(true);
        setTimeout(() => document.getElementById("review")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
      }
    };
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, []);
  return (
    <div id="review" className="scroll-mt-24">
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="pf-btn inline-flex items-center gap-2 rounded-full px-6 py-3 text-[15px] font-black text-white shadow-sm" style={{ background: acc }} aria-expanded={false}>
          <span aria-hidden>★</span> Write a review
        </button>
      ) : (
        <div className="biz-reveal">{children}</div>
      )}
    </div>
  );
}
