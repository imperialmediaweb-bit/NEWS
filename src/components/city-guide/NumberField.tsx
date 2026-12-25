"use client";
import { useState } from "react";

/** A whole number that can be cleared and typed again; the last good value stays in use meanwhile. */
export default function NumberField({ label, value, set, lo, hi }: { label: string; value: number; set: (n: number) => void; lo: number; hi: number }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label>{label}<input type="number" inputMode="numeric" min={lo} max={hi} value={draft ?? value} onBlur={() => setDraft(null)}
      onChange={(e) => { const s = e.target.value, n = Math.round(Number(s)); setDraft(s); if (s !== "" && Number.isFinite(n)) set(Math.min(hi, Math.max(lo, n))); }} /></label>
  );
}
