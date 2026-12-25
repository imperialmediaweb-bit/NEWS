import { partnerOffers } from "@/lib/cj";
import { toCard } from "@/lib/offer-card";
import OfferTickets from "@/components/OfferTickets";
import "./partner-offers.css";

/** Offers of approved CJ partners. Renders nothing at all when the place is off or no partner has a live link. */
export default async function PartnerOffers(p: { site: string; state: string; city: string; citySlug: string; page: string; max?: number; wrap?: string }) {
  const { offers, links, total } = await partnerOffers(p).catch(() => ({ offers: [], links: [], total: 0 }));
  if (!offers.length && !links.length) return null;
  const box = (
    <section aria-label="Partner offers" className="po noskim">
      <h3>Codes and offers for {p.city}</h3>
      <p className="po-note"><b>Affiliate links.</b> If you book through them we may earn a commission, at no extra cost to you.</p>
      <OfferTickets offers={offers.map(toCard)} links={links.map((l) => ({ id: l.id, seller: l.advertiser, url: l.url }))} city={p.citySlug} page={p.page} finder={total + links.length >= 3 && /^(guide-deals|things-to-do)$/.test(p.page)} />
    </section>
  );
  return p.wrap ? <div className={p.wrap}>{box}</div> : box;
}
