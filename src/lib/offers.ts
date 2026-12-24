import type { SiteConfig } from "@/config/site-config";
import { catalog, priceLabel, usd, FREE_ITEMS } from "@/lib/catalog";

/**
 * Every owner offer, with today's prices, as a short email block (welcome email, "your listing
 * is live" reply). Built from the shared catalog, so it always matches the site.
 */
const c = (env: string | undefined, d: number) => Number(env || d);
const li = (x: string) => `<li style="margin:0 0 6px">${x}</li>`;

export function offersHtml(site: SiteConfig) {
  const d = `https://${site.domain}`;
  const all = catalog(site.name);
  const row = (id: string) => { const o = all.find((x) => x.id === id)!; return `<b>${o.name}, ${priceLabel(o)}${o.save ? ` (save ${usd(o.save)})` : ""}:</b> ${o.blurb} <a href="${d}${o.href}">details</a>`; };
  return `<p style="margin:18px 0 6px"><b>Everything we offer</b> (all of it on one page: <a href="${d}/directory/for-owners">${site.domain}/directory/for-owners</a>)</p>
<p style="margin:0 0 4px"><b>Free</b></p>
<ul style="margin:0 0 10px;padding-left:20px">${FREE_ITEMS.map(li).join("")}</ul>
<p style="margin:0 0 4px"><b>Your free article, in 3 steps</b></p>
<ol style="margin:0 0 10px;padding-left:20px">${[
    `Claim your listing, then open <b>Your free marketing kit</b> in your dashboard (${d}/directory/owner) and download the window or door sticker. Print it at home or at any print shop (FedEx Office, Staples, UPS Store) and put it on your front door or window.`,
    "Show us: upload a photo of the sticker on your door or window in the same kit (we check it in a few seconds), or put our badge on your website and paste the page link in the kit (we check it by ourselves).",
    `Once it's confirmed, your free article unlocks in your dashboard: answer a few questions about your business and it's published in ${site.name}. One per business.`,
  ].map(li).join("")}</ol>
<p style="margin:0 0 4px"><b>Get found first</b></p>
<ul style="margin:0 0 10px;padding-left:20px">${["spotlight", "spotlight_home"].map(row).map(li).join("")}</ul>
<p style="margin:0 0 4px"><b>Monthly, cancel anytime</b></p>
<ul style="margin:0 0 10px;padding-left:20px">${["pro_ai", "pro", "ai"].map(row).map(li).join("")}</ul>
<p style="margin:0 0 4px"><b>In the news</b></p>
<ul style="margin:0 0 10px;padding-left:20px">${["interview", "sponsored", "press", "opening"].map(row).map(li).join("")}</ul>
<p style="margin:0 0 4px"><b>Extras</b></p>
<ul style="margin:0 0 10px;padding-left:20px">${["deal", "photos"].map(row).map(li).join("")}</ul>
<p style="margin:0 0 10px">Just reply to this email if you'd like any of these and we'll set it up.</p>
<p style="margin:0 0 10px"><b>What tool would help your business?</b> Online payments, text reminders, a loyalty card, gift cards, invoices… Reply and tell us: we build what owners ask for most.</p>`;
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
    `<b>One region, $94:</b> the same release on 10 state news sites of one region (Northeast, Midwest, South or West)`,
    `<b>Whole network, ${usd(net)}:</b> the same release on all 49 of our state news sites`,
  ].map(li).join("")}</ul>
<p style="margin:0 0 4px"><b>Monthly plans for agencies</b> (each article on all 49 papers, cancel anytime)</p>
<ul style="margin:0 0 10px;padding-left:20px">${[
    "<b>Bronze, $129/month:</b> 1 article × 49 newspapers",
    "<b>Silver, $239/month:</b> 2 articles × 49 newspapers",
    "<b>Gold, $449/month:</b> 4 articles × 49 newspapers",
    "<b>Platinum, $799/month:</b> 8 articles × 49 newspapers",
  ].map(li).join("")}</ul>
<p style="margin:0 0 4px"><b>Packs</b> (paid once, used within 12 months, any of the 49 papers)</p>
<ul style="margin:0 0 10px;padding-left:20px">${[
    "<b>3 releases, $119</b>", "<b>5 releases, $179</b>", "<b>10 releases, $299</b>",
  ].map(li).join("")}</ul>
<p>All plans and packs: <a href="${d}/agency-plans">${site.domain}/agency-plans</a></p>
<p>${site.name}</p>`;
}
