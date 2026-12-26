import type { SiteConfig } from "@/config/site-config";
import { TOWN_PACKS, townPrice, townText, usdWhole } from "@/lib/town-packs";

/** To someone who asked for the same business in many towns: the first page is live and free, the others are paid. One email per person. */
type Input = { site: SiteConfig; name: string; city: string; slug: string; towns: string[]; dash: string; postal?: string; unsub?: string };
const e = (x: string) => String(x).replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);
const INK = "#1d2430", SOFT = "#4a5160", SERIF = "Georgia,'Times New Roman',serif";

export const moreTownsSubject = (name: string, city: string) => `${name} is live in ${city}`.slice(0, 180);
export function moreTownsHtml({ site, name, city, slug, towns, dash, postal, unsub }: Input) {
  const d = `https://${site.domain}`, acc = site.accent || "#b91c1c";
  const order = `${d}/directory/towns?b=${slug}&amp;towns=${encodeURIComponent(towns.join("|"))}`;
  const total = townPrice(towns.length);
  const pack = (p: { n: number; cents: number }) => `<td width="33%" align="center" style="padding:14px 4px;border:3px solid ${INK};background:#fff6e3;vertical-align:top"><span style="font-size:15px;font-weight:bold">${p.n} ${p.n === 1 ? "town" : "towns"}</span><br><span style="font-family:${SERIF};font-size:32px;line-height:1.2;font-weight:bold">${usdWhole(p.cents)}</span><br><span style="font-size:14px;color:${SOFT}">${p.n === 1 ? "for one" : `${usdWhole(p.cents / p.n)} each`}</span></td>`;
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:${INK};max-width:600px;margin:0 auto;background:#ffffff">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${acc}" style="background:${acc}">
<tr><td style="padding:26px 24px 0;text-align:center;color:#ffffff">
<p style="margin:0;font-size:16px;font-weight:bold">${e(site.name)}</p>
<h1 style="font-family:${SERIF};font-size:34px;line-height:1.15;margin:12px 0 10px;color:#ffffff">${e(name)} is live in ${e(city)}</h1>
<p style="margin:0 0 14px;font-size:17px"><a href="${d}/directory/listing/${slug}" style="color:#ffffff;font-weight:bold">See your free page</a></p>
</td></tr>
<tr><td style="padding:0;font-size:0;line-height:0"><img src="${d}/email/street.png" width="600" alt="" style="display:block;width:100%;height:auto;border:0"></td></tr></table>
<div style="padding:0 20px 28px">
<h2 style="font-family:${SERIF};font-size:26px;line-height:1.25;margin:30px 0 8px">You asked for ${towns.length} more ${towns.length === 1 ? "town" : "towns"}</h2>
<p style="margin:0 0 12px;font-size:17px">${e(towns.map(townText).join("; "))}</p>
<p style="margin:0 0 18px;font-size:17px">Every business gets one page free. The other towns are paid once and stay up for 12 months.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>${TOWN_PACKS.map(pack).join("")}</tr></table>
<p style="margin:18px 0;font-size:17px">All ${towns.length}: <b>${usdWhole(total.cents)}</b>. You can also keep only the ones you need.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="${acc}" style="background:${acc};border-radius:10px"><a href="${order}" style="display:block;padding:18px 12px;color:#ffffff;text-decoration:none;font-weight:bold;font-size:20px">Choose my towns</a></td></tr></table>
<p style="margin:12px 0 0;font-size:15px;color:${SOFT}">Paid pages are marked “Sponsored listing”. If we can't accept your order, you get a full refund.</p>
<p style="margin:24px 0 0;font-size:16px"><a href="${dash}" style="color:${INK};font-weight:bold">Edit my page</a>, or reply to this email with any question.</p>
${postal ? `<p style="margin:30px 0 0;text-align:center;font-size:12px;color:#666666">${e(site.name)}, ${e(postal)}<br>You get this because ${e(name)} was sent to our business directory with this email address.${unsub ? ` <a href="${unsub}" style="color:#666666">Unsubscribe</a>` : ""}</p>` : ""}
</div></div>`;
}
