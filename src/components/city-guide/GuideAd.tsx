import type { GuideAd } from "@/lib/guide-ads";

/** One paid spot. `sponsor` is the guide's single monthly sponsor; the others are 3 or 7 day banners. */
export default function GuideAdView({ ad, sponsor, guide }: { ad: GuideAd; sponsor?: boolean; guide: string }) {
  return (
    <a className={`cg-ad${sponsor ? " cg-ad-main" : ""}`} href={ad.url} target="_blank" rel="sponsored nofollow noopener" data-track={sponsor ? "guide_sponsor" : "guide_banner"}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {ad.img && <img src={ad.img} alt="" loading="lazy" />}
      <span><small>{sponsor ? `Sponsored. ${guide} Express Guide sponsor${ad.casino ? ". 21+" : ""}` : "Sponsored"}</small><b>{ad.business}</b>{ad.line}</span>
      <i>Visit website</i>
    </a>
  );
}

/** An unsold spot: one quiet line for owners. */
export const OpenSpot = ({ guide, slug }: { guide: string; slug: string }) => (
  <p className="cg-open">Your business could be here, in front of people planning {guide}. <a href={`/guide/${slug}/advertise`} data-track="guide_open_spot">See the spots, from $19</a></p>
);
