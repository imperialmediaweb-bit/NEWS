"use client";

export default function PrintButton({ label = "Print coupon", className = "", style }: { label?: string; className?: string; style?: React.CSSProperties }) {
  return <button type="button" onClick={() => window.print()} className={className} style={style}>🖨 {label}</button>;
}
