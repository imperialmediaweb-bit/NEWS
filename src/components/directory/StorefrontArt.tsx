/**
 * A drawn storefront in the paper's colors, with the business's name on the sign and its
 * trade's icon in the window: the picture for listings that have no photo of their own.
 */
export default function StorefrontArt({ name, icon, ink, acc }: { name: string; icon: string; ink: string; acc: string }) {
  const sign = name.length > 26 ? `${name.slice(0, 25)}…` : name;
  const fs = sign.length > 18 ? 22 : sign.length > 12 ? 27 : 32;
  const stripes = Array.from({ length: 10 }, (_, i) => `<rect x="${40 + i * 52}" y="150" width="26" height="54" fill="${acc}"/>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 460" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fdf6e9"/><stop offset="1" stop-color="#f3e7d2"/></linearGradient></defs>
<rect width="600" height="460" fill="url(#sky)"/>
<circle cx="510" cy="70" r="34" fill="${acc}" opacity=".18"/>
<rect x="0" y="410" width="600" height="50" fill="${ink}" opacity=".12"/>
<rect x="40" y="70" width="520" height="345" rx="6" fill="#ffffff" stroke="${ink}" stroke-width="6"/>
<rect x="40" y="70" width="520" height="80" fill="${ink}"/>
<text x="300" y="${118 + fs / 3}" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="${fs}" fill="#ffffff">${sign.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</text>
<rect x="40" y="150" width="520" height="54" fill="#ffffff"/>${stripes}
<path d="M40 204 ${Array(10).fill("q13 16 26 0 q13 16 26 0").join(" ")}" fill="none" stroke="${acc}" stroke-width="6"/>
<rect x="72" y="234" width="250" height="150" rx="4" fill="${ink}" opacity=".08" stroke="${ink}" stroke-width="5"/>
<line x1="197" y1="234" x2="197" y2="384" stroke="${ink}" stroke-width="4" opacity=".5"/>
<rect x="362" y="234" width="160" height="176" rx="4" fill="${ink}" opacity=".85"/>
<rect x="380" y="254" width="124" height="80" rx="3" fill="#ffffff" opacity=".25"/>
<circle cx="490" cy="350" r="7" fill="${acc}"/>
<rect x="372" y="218" width="140" height="10" rx="3" fill="${acc}"/>
<text x="442" y="304" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="20" fill="#ffffff">OPEN</text>
<rect x="56" y="384" width="282" height="14" rx="4" fill="${ink}" opacity=".25"/>
</svg>`;
  return (
    <div className="absolute inset-0">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`} alt="" className="h-full w-full object-cover" />
      <span className="absolute left-[19%] top-[64%] -translate-x-1/2 -translate-y-1/2 text-[54px] md:text-[64px]" aria-hidden>{icon}</span>
    </div>
  );
}
