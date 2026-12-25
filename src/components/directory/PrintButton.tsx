"use client";

const OLD: React.CSSProperties = { padding: "10px 18px", borderRadius: 8, border: 0, background: "#111", color: "#fff", fontWeight: 700, cursor: "pointer" };

/** Without props: the original black "Print / save as PDF" button (certificates, framed article). */
export default function PrintButton({ label, className, style }: { label?: string; className?: string; style?: React.CSSProperties }) {
  if (!label && !className && !style) return <button type="button" onClick={() => window.print()} style={OLD}>Print / save as PDF</button>;
  return <button type="button" onClick={() => window.print()} className={className} style={style}>🖨 {label || "Print"}</button>;
}
