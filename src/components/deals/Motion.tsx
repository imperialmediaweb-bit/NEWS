"use client";
import { useEffect } from "react";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Small paper coupons thrown from an element: the reader found all the signs, finished the five or uncovered the code. */
export function burst(from: Element | null) {
  if (!from || calm()) return;
  const r = from.getBoundingClientRect(), box = document.createElement("div");
  if (r.bottom < 0 || r.top > innerHeight) return;
  box.className = "dn-burst"; box.setAttribute("aria-hidden", "true"); document.body.append(box);
  const x = r.left + r.width / 2, y = Math.min(innerHeight - 60, r.top + r.height / 2);
  const all = Array.from({ length: 30 }, (_, i) => {
    const s = document.createElement("i"), a = -Math.PI * (0.08 + Math.random() * 0.84), v = 150 + Math.random() * 270, turn = (Math.random() - 0.5) * 900;
    s.style.background = ["#e2ae4c", "#fbf0d9", "var(--acc,#c0392b)"][i % 3]; box.append(s);
    const dx = Math.cos(a) * v, up = Math.sin(a) * v, at = (kx: number, dy: number, k: number) => `translate(${x + dx * kx}px,${y + dy}px) rotate(${turn * k}deg)`;
    return s.animate([{ transform: at(0, 0, 0), opacity: 1 }, { transform: at(0.7, up, 0.5), opacity: 1, offset: 0.4, easing: "ease-in" }, { transform: at(1.15, up + 520, 1), opacity: 0 }], { duration: 1500 + Math.random() * 700, easing: "cubic-bezier(.15,.7,.4,1)", fill: "forwards" }).finished;
  });
  Promise.allSettled(all).then(() => box.remove());
}

const PULL = ".dn-post,.fd .wi-btn,.cp-sign button", LIGHT = ".cp-cards li,.fd-deal,.cp-tags li";
/** Mouse only, from the Imperial Design System: main buttons lean toward the pointer, coupons carry a light under it. */
export default function Motion() {
  useEffect(() => {
    if (calm() || !matchMedia("(hover:hover) and (pointer:fine)").matches) return;
    let raf = 0, pulled: HTMLElement | null = null;
    const move = (e: PointerEvent) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const t = e.target as Element | null, b = t?.closest?.<HTMLElement>(PULL) || null, c = t?.closest?.<HTMLElement>(LIGHT);
        if (pulled && pulled !== b) pulled.style.translate = "";
        pulled = b;
        if (b) { const r = b.getBoundingClientRect(); b.style.translate = `${((e.clientX - r.left) / r.width - 0.5) * 12}px ${((e.clientY - r.top) / r.height - 0.5) * 9}px`; }
        if (c) { const r = c.getBoundingClientRect(); c.style.setProperty("--mx", `${e.clientX - r.left}px`); c.style.setProperty("--my", `${e.clientY - r.top}px`); }
      });
    };
    addEventListener("pointermove", move, { passive: true });
    return () => { removeEventListener("pointermove", move); cancelAnimationFrame(raf); };
  }, []);
  return null;
}
