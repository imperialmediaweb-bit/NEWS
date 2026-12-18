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
    pr: c(process.env.PRICE_PRESS_RELEASE_CENTS, 4900),
    interview: c(process.env.PRICE_OWNER_INTERVIEW_CENTS, 7900), opening: c(process.env.PRICE_GRAND_OPENING_CENTS, 3900),
    deal: c(process.env.PRICE_DEAL_CENTS, 1900), photos: c(process.env.PRICE_PHOTO_PACK_CENTS, 1900),
  };
  const d = `https://${site.domain}`;
  const li = (x: string) => `<li style="margin:0 0 6px">${x}</li>`;
  return `<p style="margin:18px 0 6px"><b>Everything we offer</b></p>
<p style="margin:0 0 4px"><b>Free once you claim your listing</b></p>
<ul style="margin:0 0 10px;padding-left:20px">${[
    "Edit your details, add photos and reply to reviews",
    "Your marketing kit, in your colors, ready to download and print: a window sticker, a round door sticker, a car sticker, a counter card that asks for reviews, thank-you cards with a QR code, a framed certificate of verification, a \"Review us\" QR sign, a post for Facebook and Instagram, an email signature, a badge for your website and a live reviews box for your website",
    "The \"Ask AI\" box on your page, which answers customers' questions from your listing, and their questions sent to you by email",
    "Messages and quote requests from customers, straight to your email",
    "Reader reviews, the Express Score and a place in Readers' Choice, our yearly vote",
    `One free article about your business in ${site.name} when you display the sticker or badge`,
  ].map(li).join("")}</ul>
<p style="margin:0 0 4px"><b>Your free article, in 3 steps</b></p>
<ol style="margin:0 0 10px;padding-left:20px">${[
    `Claim your listing, then open <b>Your free marketing kit</b> in your dashboard (${d}/directory/owner) and download the window or door sticker. Print it at home or at any print shop (FedEx Office, Staples, UPS Store) and put it on your front door or window.`,
    "Show us: upload a photo of the sticker on your door or window in the same kit (we check it in a few seconds), or put our badge on your website and paste the page link in the kit (we check it by ourselves).",
    `Once it's confirmed, your free article unlocks in your dashboard: answer a few questions about your business and it's published in ${site.name}. One per business.`,
  ].map(li).join("")}</ol>
<p style="margin:0 0 4px"><b>Monthly, cancel anytime</b></p>
<ul style="margin:0 0 10px;padding-left:20px">${[
    `<b>Verified Pro, ${usd(p.pro)}/month:</b> a "Book online" button to your booking page, a ✓ Verified mark, a full profile (services, prices, team) and ready-written replies to your reviews`,
    `<b>AI Assistant, ${usd(p.ai)}/month:</b> answers your customers 24/7 in English and Spanish, on your listing and on your own website, and takes appointment requests that sync with your calendar`,
    `<b>Both together, ${usd(c(process.env.PRICE_PRO_AI_BUNDLE_CENTS, 1500))}/month</b> (save ${usd(p.pro + p.ai - c(process.env.PRICE_PRO_AI_BUNDLE_CENTS, 1500))})`,
  ].map(li).join("")}</ul>
<p style="margin:0 0 4px"><b>One-time</b></p>
<ul style="margin:0 0 10px;padding-left:20px">${[
    `<b>Business Spotlight, ${usd(p.spot)}/year:</b> first place in your town's category for 12 months, with a profile article in the paper`,
    `<b>Sponsored article, ${usd(p.sponsored)}:</b> your own story in ${site.name} (<a href="${d}/sponsored-posts">details</a>)`,
    `<b>Press release, ${usd(p.pr)}:</b> your news in ${site.name} (<a href="${d}/press-release">details</a>)`,
    `<b>Meet the Owner interview, ${usd(p.interview)}:</b> a feature on you and your business; answer the questions by voice if you like (<a href="${d}/meet-the-owner">details</a>)`,
    `<b>Grand Opening announcement, ${usd(p.opening)}:</b> for a new business or a new location`,
    `<b>Deal or coupon, ${usd(p.deal)}:</b> on your listing and in our deals section for up to 30 days`,
    `<b>AI Photo Pack, ${usd(p.photos)}:</b> a Facebook cover, an Instagram post, a Google Business post and a Zoom background made for your business`,
  ].map(li).join("")}</ul>
<p style="margin:0 0 10px">Just reply to this email if you'd like any of these and we'll set it up.</p>`;
}

/** The reply to PR agencies and companies with press releases: single, whole network, monthly plans and packs. */
export function prOffersHtml(site: SiteConfig) {
  const one = c(process.env.PRICE_PRESS_RELEASE_CENTS, 4900), net = c(process.env.PRICE_NETWORK_CENTS, 14900), sp = c(process.env.PRICE_SPONSORED_CENTS, 4900);
  const d = `https://${site.domain}`;
  const li = (x: string) => `<li style="margin:0 0 6px">${x}</li>`;
  return `<p>Hello,</p>
<p>Thanks for reaching out to ${site.name}. Press releases and sponsored articles are published here as paid, clearly labelled content. You send it and pay online, and it goes live within about 30 minutes, with the link, a certificate of publication and a delivery report by email.</p>
<p style="margin:14px 0 4px"><b>Single articles</b></p>
<ul style="margin:0 0 10px;padding-left:20px">${[
    `<b>Press release, ${usd(one)}</b> in ${site.name} (<a href="${d}/press-release">publish now</a>)`,
    `<b>Sponsored article, ${usd(sp)}</b> in ${site.name} (<a href="${d}/sponsored-posts">publish now</a>)`,
    `<b>Whole network, ${usd(net)}:</b> the same release on all 50 of our state news sites`,
  ].map(li).join("")}</ul>
<p style="margin:0 0 4px"><b>Monthly plans for agencies</b> (any of the 50 papers, cancel anytime)</p>
<ul style="margin:0 0 10px;padding-left:20px">${[
    "<b>Agency 5, $99/month:</b> 5 articles, about $20 each",
    "<b>Agency 10, $169/month:</b> 10 articles, about $17 each",
    "<b>Agency 15, $229/month:</b> 15 articles, about $15 each",
  ].map(li).join("")}</ul>
<p style="margin:0 0 4px"><b>Packs</b> (paid once, used within 12 months, any of the 50 papers)</p>
<ul style="margin:0 0 10px;padding-left:20px">${[
    "<b>3 releases, $119</b>", "<b>5 releases, $179</b>", "<b>10 releases, $299</b>",
  ].map(li).join("")}</ul>
<p>All plans and packs: <a href="${d}/agency-plans">${site.domain}/agency-plans</a></p>
<p>${site.name}</p>`;
}
