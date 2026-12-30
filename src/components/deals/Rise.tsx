/** A headline whose words rise into place once. Plain text for search engines and screen readers; only transform moves. */
export default function Rise({ text }: { text: string }) {
  return <>{text.split(" ").map((w, i) => <span key={i}>{i ? " " : ""}<span className="dn-w"><span style={{ animationDelay: `${i * 45}ms` }}>{w}</span></span></span>)}</>;
}
