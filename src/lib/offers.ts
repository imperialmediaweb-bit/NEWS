import type { SiteConfig } from "@/config/site-config";

/**
 * Every owner offer, with today's prices, as a short email block: sent to new owners
 * (welcome email, "your listing is live" reply) so they see all of it once.
 */
const usd = (cents: number) => `$${(cents / 100).toFixed(0)}`;
const c = (env: string | undefined, d: number) => Number(env || d);

export function offersHtml(site: SiteConfig) {
  const p = {
    pro: c(process.env.PRICE_VERIFIED_PRO_CENTS, 900), ai: c(process.env.PRICE_AI_ASSISTANT_CENTS, 900),
    spot: c(process.env.PRICE_SPOTLIGHT_CENTS, 4900), sponsored: c(process.env.PRICE_SPONSORED_CENTS, 4900),
    pr: c(process.env.PRICE_PRESS_RELEASE_CENTS, 4900), network: c(process.env.PRICE_NETWORK_CENTS, 14900),
    interview: c(process.env.PRICE_OWNER_INTERVIEW_CENTS, 7900), opening: c(process.env.PRICE_GRAND_OPENING_CENTS, 3900),
    deal: c(process.env.PRICE_DEAL_CENTS, 1900), photos: c(process.env.PRICE_PHOTO_PACK_CENTS, 1900),
  };
  const d = `https://${site.domain}`;
  const li = (x: string) => `<li style="margin:0 0 6px">${x}</li>`;
  return `<p style="margin:18px 0 6px"><b>Everything we offer</b></p>
<p style="margin:0 0 4px"><b>Free once you claim your listing</b></p>
<ul style="margin:0 0 10px;padding-left:20px">${[
    "Edit your details, add photos and reply to reviews",
    "A marketing kit: window and door stickers, a printable certificate, QR cards that bring you reviews, and a badge for your website",
    `One free article about your business in ${site.name} when you display the sticker or badge`,
  ].map(li).join("")}</ul>
<p style="margin:0 0 4px"><b>Monthly, cancel anytime</b></p>
<ul style="margin:0 0 10px;padding-left:20px">${[
    `<b>Verified Pro, ${usd(p.pro)}/month:</b> a "Book online" button to your booking page, a ✓ Verified mark, a full profile (services, prices, team) and ready-written replies to your reviews`,
    `<b>AI Assistant, ${usd(p.ai)}/month:</b> answers your customers 24/7 in English and Spanish, on your listing and on your own website, and takes appointment requests that sync with your calendar`,
  ].map(li).join("")}</ul>
<p style="margin:0 0 4px"><b>One-time</b></p>
<ul style="margin:0 0 10px;padding-left:20px">${[
    `<b>Business Spotlight, ${usd(p.spot)}/year:</b> first place in your town's category for 12 months, with a profile article in the paper`,
    `<b>Sponsored article, ${usd(p.sponsored)}:</b> your own story in ${site.name} (<a href="${d}/sponsored-posts">details</a>)`,
    `<b>Press release, ${usd(p.pr)}</b> in ${site.name}, or <b>${usd(p.network)} in all 50 of our state papers</b> (<a href="${d}/press-release">details</a>)`,
    `<b>Meet the Owner interview, ${usd(p.interview)}:</b> a feature on you and your business; answer the questions by voice if you like (<a href="${d}/meet-the-owner">details</a>)`,
    `<b>Grand Opening announcement, ${usd(p.opening)}:</b> for a new business or a new location`,
    `<b>Deal or coupon, ${usd(p.deal)}:</b> on your listing and in our deals section for up to 30 days`,
    `<b>AI Photo Pack, ${usd(p.photos)}:</b> a Facebook cover, an Instagram post, a Google Business post and a Zoom background made for your business`,
  ].map(li).join("")}</ul>
<p style="margin:0 0 10px">Just reply to this email if you'd like any of these and we'll set it up.</p>`;
}
