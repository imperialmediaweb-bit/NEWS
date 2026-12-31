import { pic } from "@/lib/pic";
import CopyCode from "@/components/deals/CopyCode";
import { dealArt } from "@/config/deal-art";
import "./deal-ticket.css";

type Deal = { id: number; title: string; details?: string | null; code?: string | null; expires_at: string | Date };

/** A business's coupon on its own page: the business first, the paper as a small line at the foot. */
export default function DealTicket({ d, biz, logo, city, category, siteSlug, siteName, acc, ink }: {
  d: Deal; biz: string; logo: string | null; city: string; category: string; siteSlug: string; siteName: string; acc: string; ink: string;
}) {
  const until = new Date(d.expires_at).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });
  const price = d.title.match(/^\s*(\$\d[\d,.]*(?:\s+off)?|\d{1,3}% off)\s+(.+)$/i);
  return (
    <article className="dt" style={{ ["--acc" as string]: acc, ["--ink" as string]: ink }}>
      <div className="dt-art">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={dealArt(`${d.title} ${d.details || ""}`, siteSlug, category)} alt="" loading="lazy" />
      </div>
      <div className="dt-main">
        <div className="dt-biz">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {logo && <img src={pic(logo, 160)} alt="" loading="lazy" />}
          <p><b>{biz}</b><span>{city}</span></p>
        </div>
        <h3 className="dt-title">{price ? <><strong>{price[1]}</strong> {/off$/i.test(price[1]) ? price[2] : price[2].charAt(0).toUpperCase() + price[2].slice(1)}</> : d.title}</h3>
        {d.details && <p className="dt-details">{d.details}</p>}
        <p className="dt-paper">
          <span>Generated in the Directory by</span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/logos/${siteSlug}.svg`} alt={siteName} loading="lazy" />
        </p>
      </div>
      <div className="dt-stub">
        <span className="dt-cut" aria-hidden><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><g className="dt-b1"><circle cx="6" cy="6" r="3" /><path d="M8.12 8.12 20 20" /></g><g className="dt-b2"><circle cx="6" cy="18" r="3" /><path d="M8.12 15.88 20 4" /></g></svg></span>
        {d.code && <div className="dt-code"><CopyCode code={d.code} done="Copied. Mention it when you call or book" /></div>}
        <p className="dt-until">Valid until <b>{until}</b></p>
        <a href={`/directory/coupon/${d.id}`}>Print coupon</a>
      </div>
    </article>
  );
}
