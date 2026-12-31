"use client";
import { useEffect, useRef, useState } from "react";

/** Copies in the same tap that opens the store. Older browsers and some in-app ones have no clipboard API, so a hidden field does it there. */
export function copyText(t: string) {
  const old = () => {
    const f = document.createElement("textarea"); f.value = t; f.setAttribute("readonly", ""); f.style.cssText = "position:fixed;top:0;opacity:0";
    document.body.appendChild(f); f.select(); f.setSelectionRange(0, t.length); try { document.execCommand("copy"); } catch {} f.remove();
  };
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(t).catch(old); else old();
}

/** A coupon code: one tap copies it and opens the store. Without a store link it only copies. */
export default function CopyCode({ code, href, rel, inline, done: doneText = "Copied, paste at checkout" }: { code: string; href?: string; rel?: string; inline?: boolean; done?: string }) {
  const [done, setDone] = useState(false), t = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(t.current), []);
  const copy = () => { copyText(code); setDone(true); clearTimeout(t.current); t.current = setTimeout(() => setDone(false), 60000); };
  const style: React.CSSProperties = { display: "inline-flex", flexDirection: inline ? "row" : "column", alignItems: inline ? "baseline" : "center", gap: 6, maxWidth: "100%", minHeight: 0, margin: 0, padding: 0, border: 0, background: "none", color: "inherit", font: "inherit", textDecoration: "none", cursor: "pointer" };
  const body = <><code style={{ userSelect: "none", cursor: "pointer" }}>{code}</code><span aria-live="polite" style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.3 }}>{done ? (inline ? "Copied" : doneText) : inline ? "" : href ? "Copy and open store" : "Copy the code"}</span></>;
  return href
    ? <a href={href} rel={rel} target="_blank" data-track="partner_offer" onClick={copy} style={style}>{body}</a>
    : <button type="button" onClick={copy} style={style}>{body}</button>;
}
