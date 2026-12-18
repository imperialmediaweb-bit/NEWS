"use client";
import { useEffect } from "react";

/**
 * Light motion for the business profile, after three effects of the Imperial Design System
 * (StaggeredGridReveal, SpotlightCard, the score count-up), rewritten without a library:
 *   [data-fx="reveal"]  fades up when it scrolls into view, staggered within its parent
 *   [data-fx="spot"]    a soft light follows the pointer across the card
 *   [data-fx="count"]   counts up to its number once visible
 *   [data-fx="bar"]     grows to its width once visible
 * Nothing moves for people who ask for reduced motion.
 */
export default function ProfileFx() {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const all = Array.from(document.querySelectorAll<HTMLElement>("[data-fx]"));
    if (reduce || !("IntersectionObserver" in window)) { all.forEach((el) => el.classList.add("fx-in")); return; }
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        const el = en.target as HTMLElement;
        const sibs = Array.from(el.parentElement?.querySelectorAll<HTMLElement>(':scope > [data-fx="reveal"]') || []);
        el.style.transitionDelay = `${Math.min(Math.max(sibs.indexOf(el), 0), 6) * 70}ms`;
        el.classList.add("fx-in");
        if (el.dataset.fx === "count") {
          const to = Number(el.dataset.to || 0), t0 = performance.now();
          const step = (t: number) => { const k = Math.min(1, (t - t0) / 900); el.textContent = String(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(step); };
          requestAnimationFrame(step);
        }
        io.unobserve(el);
      }
    }, { threshold: 0.15, rootMargin: "0px 0px -6% 0px" });
    all.forEach((el) => io.observe(el));
    const move = (e: PointerEvent) => {
      const card = (e.target as HTMLElement).closest<HTMLElement>('[data-spot]');
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--sx", `${e.clientX - r.left}px`); card.style.setProperty("--sy", `${e.clientY - r.top}px`);
    };
    document.addEventListener("pointermove", move, { passive: true });
    return () => { io.disconnect(); document.removeEventListener("pointermove", move); };
  }, []);
  return (
    <style dangerouslySetInnerHTML={{ __html: `
.pf-display{font-family:'Playfair Display',Georgia,'Times New Roman',serif;letter-spacing:-.01em}
@media (prefers-reduced-motion:no-preference){
[data-fx="reveal"]{opacity:0;transform:translateY(18px);transition:opacity .7s cubic-bezier(.16,1,.3,1),transform .7s cubic-bezier(.16,1,.3,1)}
[data-fx="reveal"].fx-in{opacity:1;transform:none}
[data-fx="bar"]{transform:scaleX(0);transform-origin:left;transition:transform 1s cubic-bezier(.16,1,.3,1) .15s}
[data-fx="bar"].fx-in{transform:scaleX(1)}
[data-spot]{position:relative;transition:transform .35s cubic-bezier(.16,1,.3,1),box-shadow .35s}
[data-spot]:hover{transform:translateY(-2px);box-shadow:0 18px 40px -24px rgba(0,0,0,.35)}
[data-spot]::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity .3s;background:radial-gradient(260px circle at var(--sx,50%) var(--sy,50%),rgba(255,255,255,.55),transparent 65%);mix-blend-mode:soft-light}
[data-spot]:hover::after{opacity:1}
.pf-btn{transition:transform .25s cubic-bezier(.16,1,.3,1),box-shadow .25s,border-color .2s}
.pf-btn:hover{transform:translateY(-2px)}
.pf-call:hover{box-shadow:0 14px 28px -12px rgba(0,0,0,.45)}
.pf-photo img{transition:transform 1.2s cubic-bezier(.16,1,.3,1)}
.pf-photo:hover img{transform:scale(1.04)}
}` }} />
  );
}
