import { partnerOffers } from "@/lib/cj";

/** Offers of approved CJ partners. Renders nothing at all when the place is off or no partner has a live link. */
export default async function PartnerOffers(p: { site: string; state: string; city: string; citySlug: string; page: string; max?: number; wrap?: string }) {
  const { offers, links } = await partnerOffers(p).catch(() => ({ offers: [], links: [] }));
  if (!offers.length && !links.length) return null;
  const a = { target: "_blank", rel: "sponsored nofollow noopener", "data-track": "partner_offer", style: { textDecoration: "underline", fontWeight: 700 } };
  const box = (
    <section aria-label="Partner offers" style={{ marginTop: 32, padding: "18px 20px", background: "#fff", color: "#1a1a1a", border: "2px solid #c9a227" }}>
      <h3 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>Partner offers</h3>
      <p style={{ fontSize: 14.5, margin: "4px 0 0" }}><b>Affiliate links.</b> If you book through them we may earn a commission, at no extra cost to you. Terms are on the seller&apos;s page.</p>
      {!!offers.length && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))", gap: 16, marginTop: 16 }}>
          {offers.map((o) => (
            <article key={o.id} style={{ borderTop: "1px solid #d8d2c4", paddingTop: 12, overflowWrap: "anywhere" }}>
              <h4 style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.3, margin: 0 }}>{o.title}</h4>
              {o.code && <p style={{ margin: "8px 0 0" }}>Code: <b style={{ padding: "2px 10px", border: "1px solid #1a1a1a", userSelect: "all" }}>{o.code}</b></p>}
              {o.ends_at && <p style={{ fontSize: 14.5, margin: "6px 0 0" }}>Until {new Date(o.ends_at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" })}</p>}
              <p style={{ margin: "8px 0 0" }}><a href={o.url} {...a}>See the offer at {o.advertiser}</a></p>
            </article>
          ))}
        </div>
      )}
      {!!links.length && <p style={{ margin: "16px 0 0" }}>Check prices at {links.map((o, i) => <span key={o.id}>{i > 0 && ", "}<a href={o.url} {...a}>{o.advertiser}</a></span>)}</p>}
    </section>
  );
  return p.wrap ? <div className={p.wrap}>{box}</div> : box;
}
