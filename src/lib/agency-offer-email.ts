import type { SiteConfig } from "@/config/site-config";
import { AGENCY_PLANS_ON_SALE } from "@/lib/agency-plans";
import { usdYear } from "@/lib/yearly";
import { PRODUCTS } from "@/lib/paid";
import { SPOT_PACKS } from "@/lib/spotlight-packs";
import { TOWN_PACKS, usdWhole } from "@/lib/town-packs";

/** To a marketing agency when its own free page goes live, in place of the usual welcome: its page, and what it can do for its clients. */
type Input = { site: SiteConfig; name: string; city: string; slug: string; dash: string; postal?: string; unsub?: string };
const e = (x: string) => String(x).replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);
const INK = "#1d2430", SOFT = "#4a5160", SERIF = "Georgia,'Times New Roman',serif";

export const agencyOfferSubject = (name: string, city: string) => `${name} is live in ${city}`.slice(0, 180);
export function agencyOfferHtml({ site, name, city, slug, dash, postal, unsub }: Input) {
  const d = `https://${site.domain}`, acc = site.accent || "#b91c1c", plans = AGENCY_PLANS_ON_SALE();
  const each = (p: { cents: number; quota: number }) => usdWhole(Math.round(p.cents / p.quota / 100) * 100);
  const h2 = (t: string) => `<h2 style="font-family:${SERIF};font-size:25px;line-height:1.25;margin:32px 0 8px">${t}</h2>`;
  const p = (t: string) => `<p style="margin:0 0 14px;font-size:17px">${t}</p>`;
  const row = (x: (typeof plans)[number]) => `<tr><td style="padding:13px 0;border-top:1px solid #d9d3c4;font-size:17px"><b>${e(x.name)}</b><br><span style="font-size:15px;color:${SOFT}">${x.quota} ${x.quota === 1 ? "article" : "articles"} a month${x.quota > 1 ? `, about ${each(x)} each` : ""}</span></td><td align="right" style="padding:13px 0;border-top:1px solid #d9d3c4;font-family:${SERIF};font-size:27px;font-weight:bold;white-space:nowrap">${usdWhole(x.cents)}<span style="font-family:Arial,sans-serif;font-size:14px;font-weight:normal"> a month</span><br><span style="font-family:Arial,sans-serif;font-size:15px;font-weight:normal">or ${usdYear(x.cents)} a year</span></td></tr>`;
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:${INK};max-width:600px;margin:0 auto;background:#ffffff">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${acc}" style="background:${acc}">
<tr><td style="padding:26px 24px 0;text-align:center;color:#ffffff">
<p style="margin:0;font-size:16px;font-weight:bold">${e(site.name)}</p>
<h1 style="font-family:${SERIF};font-size:34px;line-height:1.15;margin:12px 0 10px;color:#ffffff">${e(name)} is live in ${e(city)}</h1>
<p style="margin:0 0 14px;font-size:17px"><a href="${d}/directory/listing/${slug}" style="color:#ffffff;font-weight:bold">See your free page</a></p>
</td></tr>
<tr><td style="padding:0;font-size:0;line-height:0"><img src="${d}/email/street.png" width="600" alt="" style="display:block;width:100%;height:auto;border:0"></td></tr></table>
<div style="padding:0 20px 28px">
<p style="margin:26px 0 0;font-size:17px">Your page is free and stays up. Here is what you can also do for your clients.</p>
${h2("One client story, 49 state newspapers")}
${p("Send one article. We rewrite it for each state and publish it on all 49 papers. You get every link and a PDF report with your logo.")}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border-bottom:1px solid #d9d3c4">${plans.map(row).join("")}</table>
<p style="margin:12px 0 18px;font-size:15px;color:${SOFT}">By the year you pay 9 months and get 12, in one payment that does not renew. By the month, cancel any time. Articles are labelled as sponsored and their links carry rel="sponsored", as Google asks.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="${acc}" style="background:${acc};border-radius:10px"><a href="${d}/agency-plans" style="display:block;padding:18px 12px;color:#ffffff;text-decoration:none;font-weight:bold;font-size:20px">See the agency plans</a></td></tr></table>
${h2("Put your clients first in their town")}
${p(`Business Spotlight: first in their town's list for 12 months, with a profile article. One is ${usdWhole(PRODUCTS.spotlight.cents)}. In a pack you pay less for each, in any state.`)}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>${SPOT_PACKS.map((x) => `<td width="50%" align="center" style="padding:14px 4px;border:3px solid ${INK};background:#fff6e3"><b style="font-size:16px">${x.n} clients</b><br><span style="font-family:${SERIF};font-size:34px;line-height:1.2;font-weight:bold">${usdWhole(x.cents)}</span><br><span style="font-size:15px">about $${Math.round(x.cents / x.n / 100)} each</span></td>`).join("")}</tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px"><tr><td align="center" bgcolor="${acc}" style="background:${acc};border-radius:10px"><a href="${d}/directory/agencies" style="display:block;padding:18px 12px;color:#ffffff;text-decoration:none;font-weight:bold;font-size:20px">Get a pack</a></td></tr></table>
${h2("List them free")}
${p(`Every real local business gets one free page. Other locations and towns are ${usdWhole(TOWN_PACKS[0].cents)} for one, ${TOWN_PACKS.slice(1).map((x) => `${usdWhole(x.cents)} for ${x.n}`).join(" or ")}, paid once for 12 months.`)}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="border:3px solid ${INK};border-radius:10px"><a href="${d}/directory/join" style="display:block;padding:14px 12px;color:${INK};text-decoration:none;font-weight:bold;font-size:18px">Add a client</a></td></tr></table>
<p style="margin:24px 0 0;font-size:16px"><a href="${dash}" style="color:${INK};font-weight:bold">Edit my page</a>, or reply to this email with any question.</p>
${postal ? `<p style="margin:30px 0 0;text-align:center;font-size:12px;color:#666666">${e(site.name)}, ${e(postal)}<br>You get this because ${e(name)} was sent to our business directory with this email address.${unsub ? ` <a href="${unsub}" style="color:#666666">Unsubscribe</a>` : ""}</p>` : ""}
</div></div>`;
}
