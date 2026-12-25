"use client";
import { useEffect } from "react";

type Rec = { lang: string; continuous: boolean; interimResults: boolean; start: () => void; stop: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };

/**
 * One microphone for the whole site: focus any textarea or text input and a 🎤 button appears in its corner. Speech becomes text in the
 * browser (Chrome, Safari, Edge); no audio reaches us. Floating, so it never
 * touches the form's own markup. Inputs opt out with data-novoice.
 */
export default function GlobalMic() {
  useEffect(() => {
    const W = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
    const R = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!R) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.setAttribute("aria-label", "Speak instead of typing");
    btn.title = "Speak instead of typing";
    btn.style.cssText = "position:fixed;z-index:9999;display:none;align-items:center;gap:6px;border:0;border-radius:999px;padding:7px 12px;font:700 13px/1 system-ui,sans-serif;color:#fff;background:#111827;box-shadow:0 6px 18px rgba(0,0,0,.25);cursor:pointer";
    document.body.appendChild(btn);
    let field: HTMLTextAreaElement | HTMLInputElement | null = null;
    let rec: Rec | null = null;
    let base = "";
    const label = () => { const small = !!field && field.getBoundingClientRect().width < 260; btn.innerHTML = rec ? (small ? "<span style='display:inline-block;width:8px;height:8px;border-radius:50%;background:#fff'></span> Stop" : "<span style='display:inline-block;width:8px;height:8px;border-radius:50%;background:#ef4444'></span> Listening… tap to stop") : (small ? "🎤" : "🎤 Speak"); btn.style.background = rec ? "#b91c1c" : "#111827"; };
    const place = () => {
      if (!field || !document.contains(field)) { btn.style.display = "none"; return; }
      const r = field.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) { btn.style.display = "none"; return; }
      btn.style.display = "inline-flex";
      const tall = field instanceof HTMLTextAreaElement && r.height > 60;
      btn.style.top = `${Math.round(tall ? r.bottom - 40 : r.top + (r.height - 30) / 2)}px`;
      btn.style.left = `${Math.round(r.right - btn.offsetWidth - 8)}px`;
    };
    const setVal = (el: HTMLTextAreaElement | HTMLInputElement, v: string) => {
      const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, el.maxLength > 0 ? v.slice(0, el.maxLength) : v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    };
    const stop = () => { rec?.stop(); };
    const eligible = (t: EventTarget | null): t is HTMLTextAreaElement | HTMLInputElement =>
      !!t && ((t instanceof HTMLTextAreaElement) || (t instanceof HTMLInputElement && (t.hasAttribute("data-voice") || ((t.type === "text" || t.type === "search") && t.tabIndex >= 0 && !/email|tel|postal|cc-|password|one-time/.test(t.autocomplete))))) && !(t as HTMLElement).hasAttribute("data-novoice") && !(t as HTMLInputElement).readOnly && !(t as HTMLInputElement).disabled;
    const onFocus = (e: FocusEvent) => { if (eligible(e.target)) { if (field !== e.target) stop(); field = e.target; label(); place(); } };
    const onBlur = () => { setTimeout(() => { if (!rec && document.activeElement !== field) { btn.style.display = "none"; field = null; } }, 150); };
    btn.addEventListener("mousedown", (e) => e.preventDefault());
    btn.addEventListener("click", () => {
      if (!field) return;
      if (rec) { stop(); return; }
      const el = field;
      const r = new R();
      r.lang = document.documentElement.lang || "en-US";
      r.continuous = true; r.interimResults = true;
      base = el.value ? el.value.replace(/\s*$/, " ") : "";
      r.onresult = (e) => {
        let fin = "", tmp = "";
        for (let i = 0; i < e.results.length; i++) { const x = e.results[i]; if (x.isFinal) fin += x[0].transcript; else tmp += x[0].transcript; }
        let t = (fin + tmp).trim();
        if (!base && t) t = t[0].toUpperCase() + t.slice(1);
        setVal(el, base + t);
      };
      r.onend = r.onerror = () => { rec = null; label(); place(); };
      rec = r; label(); place();
      try { r.start(); } catch { rec = null; label(); }
    });
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", onBlur);
    addEventListener("scroll", place, true);
    addEventListener("resize", place);
    return () => { stop(); btn.remove(); document.removeEventListener("focusin", onFocus); document.removeEventListener("focusout", onBlur); removeEventListener("scroll", place, true); removeEventListener("resize", place); };
  }, []);
  return null;
}
