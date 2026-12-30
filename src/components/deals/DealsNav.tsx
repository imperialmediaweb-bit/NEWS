import type { SiteConfig } from "@/config/site-config";
import shapes from "@/data/state-shapes.json";
import { dealsFor } from "@/lib/deals";
import { dealsTheme } from "@/lib/deals/theme";
import "./deals-nav.css";

/** Half of the scissors, drawn from the screw: the blade goes left, the ring right. */
const HALF = "M-41 .6C-28-3.4-12-4.6 1-2.9 9-1.8 14 1.6 19 5.400L17 9C10 5.6 4 3.2-2 2.4-14 1.2-28 1.4-41 .6Z";

/** The paper's own state cut out like a coupon, with gold scissors on its edge. Outlines: U.S. Census Bureau. */
const Mark = ({ slug }: { slug: string }) => {
  const [edge, cut, x, y] = (shapes as unknown as Record<string, [string, string, number, number]>)[slug.replace(/-express$/, "")] || ["", "", 60, 50];
  return (
    <svg className="dn-mark" viewBox="0 0 156 112" width="156" height="112" aria-hidden="true">
      <defs><linearGradient id="dn-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff0b8" /><stop offset=".45" stopColor="#dda63a" /><stop offset="1" stopColor="#9c6a16" /></linearGradient></defs>
      <path d={edge} fill="#fbf0d9" stroke="#d9a441" strokeWidth=".9" strokeLinejoin="round" />
      <path d={cut} fill="none" stroke="#c28a2b" strokeWidth="1.1" strokeDasharray="3.6 2.6" />
      <g transform={`translate(${x - 9} ${y - 7}) rotate(42) translate(41 0)`}>
        {[1, -1].map((s) => <g key={s} transform={`scale(1 ${s})`}><g className="dn-half"><path d={HALF} fill="url(#dn-gold)" stroke="#5e3d08" strokeWidth=".5" /><ellipse cx="27" cy="11" rx="10" ry="6.4" transform="rotate(14 27 11)" fill="none" stroke="#5e3d08" strokeWidth="4" /><ellipse cx="27" cy="11" rx="10" ry="6.4" transform="rotate(14 27 11)" fill="none" stroke="url(#dn-gold)" strokeWidth="3" /></g></g>)}
        <circle r="1.5" fill="#5e3d08" />
      </g>
    </svg>
  );
};

/** The coupon pages' own header, in the paper's colours (the paper's header is not shown there): their own name and logo, a link back to the paper, their own menu. */
export default function DealsNav({ site, on }: { site: SiteConfig; on: "coupons" | "deals" | "worth-it" }) {
  const items: Array<[string, string]> = [
    ["Live coupons", "/coupons#live"], ["Real or fake?", "/coupons#play"], ["All-year discounts", "/coupons#year"],
    ...(dealsFor(site.slug) ? [["Park tickets", "/deals"] as [string, string]] : []), ["Local coupons", "/coupons#local"], ["Is it worth it?", "/worth-it"],
  ];
  return (
    <header className="dn" style={dealsTheme(site)}>
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@0,700;1,800&family=Barlow:wght@500;700&display=swap" rel="stylesheet" />
      <div className="dn-top">
        <a href="/coupons" className="dn-logo">
          <Mark slug={site.slug} />
          <span className="dn-name"><span className="dn-state"><i />{site.state}<i /></span> <span className="dn-big">Coupons <em>&amp;</em> Deals</span></span>
        </a>
        <p>by <a href="/">{site.name}</a></p>
        <a href="/directory/deal" className="dn-post">Post a coupon</a>
      </div>
      <nav aria-label="Coupons and deals"><ul>{items.map(([t, h]) => <li key={h}><a href={h} aria-current={h === `/${on}` ? "page" : undefined}>{t}</a></li>)}</ul></nav>
    </header>
  );
}
