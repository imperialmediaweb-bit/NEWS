import type { SiteConfig } from "@/config/site-config";
import { dealsFor } from "@/lib/deals";
import { dealsTheme } from "@/lib/deals/theme";
import Motion from "./Motion";
import { EDGE_OF, HALF } from "./shape";
import "./deals-nav.css";

/** The paper's own state cut out like a coupon, with gold scissors on its edge. Outlines: U.S. Census Bureau. */
const Mark = ({ slug }: { slug: string }) => {
  const [edge, cut, x, y] = EDGE_OF(slug);
  return (
    <svg className="dn-mark" viewBox="0 0 156 112" width="156" height="112" aria-hidden="true">
      <defs><linearGradient id="dn-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff0b8" /><stop offset=".45" stopColor="#dda63a" /><stop offset="1" stopColor="#9c6a16" /></linearGradient><mask id="dn-cut" maskUnits="userSpaceOnUse" x="0" y="0" width="156" height="112"><path className="dn-trace" d={cut} pathLength={1} fill="none" stroke="#fff" strokeWidth="4" /></mask></defs>
      <path d={edge} fill="#fbf0d9" stroke="#d9a441" strokeWidth=".9" strokeLinejoin="round" />
      <path d={cut} fill="none" stroke="#c28a2b" strokeWidth="1.1" strokeDasharray="3.6 2.6" mask="url(#dn-cut)" />
      <g transform={`translate(${x - 9} ${y - 7}) rotate(42) translate(41 0)`}>
        {[1, -1].map((s) => <g key={s} transform={`scale(1 ${s})`}><g className="dn-half"><path d={HALF} fill="url(#dn-gold)" stroke="#5e3d08" strokeWidth=".5" /><ellipse cx="27" cy="11" rx="10" ry="6.4" transform="rotate(14 27 11)" fill="none" stroke="#5e3d08" strokeWidth="4" /><ellipse cx="27" cy="11" rx="10" ry="6.4" transform="rotate(14 27 11)" fill="none" stroke="url(#dn-gold)" strokeWidth="3" /></g></g>)}
        <circle r="1.5" fill="#5e3d08" />
      </g>
    </svg>
  );
};

/**
 * Right after a release a rarely visited page can come from the stored copy, which asks for style and script files that
 * are gone. Styles in the head have loaded or failed (empty sheet) by the time this runs; scripts are caught by their
 * error event, or at load by their response status. Any of them missing = open the fresh page, once.
 */
const FRESH = `(function(){var P="/_next/static/";function go(){if(/[?&]fresh=/.test(location.search))return;location.replace(location.pathname+(location.search?location.search+"&":"?")+"fresh="+Date.now()+location.hash)}
var l=document.querySelectorAll('link[rel="stylesheet"][href*="'+P+'css/"]');for(var i=0;i<l.length;i++)if(!l[i].sheet||!l[i].sheet.cssRules.length)return go();
addEventListener("error",function(e){var t=e.target;if(t&&t.tagName==="SCRIPT"&&t.src.indexOf(location.origin+P)===0)go()},true);
addEventListener("load",function(){performance.getEntriesByType("resource").forEach(function(r){if(r.responseStatus===404&&r.name.indexOf(location.origin+P)===0)go()})})})()`;

/** The coupon pages' own header, in the paper's colours (the paper's header is not shown there): their own name and logo, a link back to the paper, their own menu. */
export default function DealsNav({ site, on }: { site: SiteConfig; on: "coupons" | "deals" | "worth-it" | "snip-squad" | "post" }) {
  const items: Array<[string, string]> = [
    ["Live coupons", "/coupons#live"], ["Real or fake?", "/coupons#play"], ["All-year discounts", "/coupons#year"],
    ...(dealsFor(site.slug) ? [["Park tickets", "/deals"] as [string, string]] : []), ["Local coupons", "/coupons#local"], ["Is it worth it?", "/worth-it"], ["Snip Squad", "/snip-squad"],
  ];
  return (
    <header className="dn" style={dealsTheme(site)}>
      <script dangerouslySetInnerHTML={{ __html: FRESH }} />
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
      <Motion />
    </header>
  );
}
