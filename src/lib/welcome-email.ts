import { townPrice, townText, usdWhole } from "@/lib/town-packs";
import type { SiteConfig } from "@/config/site-config";
import { ownerOffers } from "@/lib/owner-offers";
import { expressCodes } from "@/lib/deal-express";

/**
 * The first email a business owner gets once the listing is live: the free coupon first, then the
 * dashboard and a few paid offers, with today's prices; one line about the city guide where there is one.
 * Drawings are in public/email; everything still reads with images switched off.
 */
type Input = {
  /** the $29 first article holds for this owner */ welcome: boolean;
  /** other locations and towns asked for at sign-up, "Miami, FL @ 12 Bay St" */ towns?: string[];
  site: SiteConfig; name: string; city: string; slug: string; spot?: string; dash: string; preview: string | null;
  guide?: { name: string; slug: string } | null; postal?: string; unsub?: string;
};
const e = (x: string) => String(x).replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);
const INK = "#1d2430", SOFT = "#4a5160", SERIF = "Georgia,'Times New Roman',serif";

export function welcomeHtml({ site, name, city, slug, dash, preview, guide, postal, unsub, towns = [], welcome, spot }: Input) {
  const d = `https://${site.domain}`, acc = site.accent || "#b91c1c";
  const page = `${d}/directory/listing/${slug}`, coupon = `${d}/directory/deal?b=${slug}`;
  const h = (t: string) => `<h2 style="font-family:${SERIF};font-size:24px;line-height:1.25;margin:34px 0 6px;color:${INK}">${t}</h2>`;
  const offer = (img: string, href: string, title: string, price: string, per: string, text: string) => `<tr>
<td width="60" style="width:60px;padding:14px 12px 14px 0;border-top:1px solid #e3e0d8;vertical-align:middle"><img src="${d}/email/${img}.png" width="56" height="56" alt="" style="display:block;border:0"></td>
<td style="padding:14px 0;border-top:1px solid #e3e0d8;vertical-align:middle"><a href="${href}" style="color:${INK};font-weight:bold;font-size:17px;line-height:1.3">${title}</a><br><span style="color:${SOFT};font-size:15px;line-height:1.4">${text}</span></td>
<td align="right" style="padding:14px 0 14px 12px;border-top:1px solid #e3e0d8;vertical-align:middle;white-space:nowrap;color:${INK};font-size:20px;line-height:1.2;font-weight:bold">${price}${per ? `<br><span style="font-size:14px;font-weight:normal;color:${SOFT}">${per}</span>` : ""}</td></tr>`;
  const table = (rows: string[]) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-top:10px">${rows.join("")}</table>`;
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:${INK};max-width:600px;margin:0 auto;background:#ffffff">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${acc}" style="background:${acc}">
<tr><td style="padding:26px 24px 0;text-align:center;color:#ffffff">
<p style="margin:0;font-size:16px;font-weight:bold">${e(site.name)}</p>
<h1 style="font-family:${SERIF};font-size:36px;line-height:1.12;margin:12px 0 10px;color:#ffffff">${e(name)} is live</h1>
<p style="margin:0 0 14px;font-size:17px"><a href="${page}" style="color:#ffffff;font-weight:bold">See your page</a></p>
</td></tr>
<tr><td style="padding:0;font-size:0;line-height:0"><img src="${d}/email/street.png" width="600" alt="" style="display:block;width:100%;height:auto;border:0"></td></tr></table>
<div style="padding:0 20px 28px">
<h2 style="font-family:${SERIF};font-size:28px;line-height:1.2;margin:30px 0 8px;text-align:center">Bring in customers with a coupon</h2>
<p style="margin:0 0 18px;text-align:center;font-size:17px">You offer a discount. Customers find your coupon on our site, show you the code and pay less. Posting it is free.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border:3px solid ${INK};border-radius:14px;background:#fff6e3">
<tr><td style="padding:22px 12px 22px 20px;vertical-align:middle">
<p style="margin:0;font-family:${SERIF};font-size:23px;line-height:1.2;font-weight:bold">${e(name)}</p>
<p style="margin:4px 0 14px;font-size:15px;color:${SOFT}">${e(city)}, ${e(site.state)}</p>
<span style="display:inline-block;background:${INK};color:#ffffff;border-radius:6px;padding:8px 14px;font-weight:bold;font-size:18px">${expressCodes(site.stateAbbr)[1]}</span>
</td><td width="116" align="center" bgcolor="#ffc83d" style="width:116px;padding:22px 8px;background:#ffc83d;border-left:3px dashed ${INK};border-radius:0 10px 10px 0;vertical-align:middle;font-weight:bold"><span style="font-size:48px;line-height:1">15%</span><br><span style="font-size:24px;line-height:1.2">off</span></td></tr></table>
<p style="margin:10px 0 18px;text-align:center;font-size:15px;color:${SOFT}">Example. You decide the discount: 10%, 15% or 25%.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="${acc}" style="background:${acc};border-radius:10px"><a href="${coupon}" style="display:block;padding:18px 12px;color:#ffffff;text-decoration:none;font-weight:bold;font-size:20px">Make my free coupon</a></td></tr></table>
<p style="margin:10px 0 0;text-align:center;font-size:14px;color:${SOFT}">Use this same email address, then confirm by link.</p>
${towns.length ? `${h(`Your other ${towns.length === 1 ? "location" : `${towns.length} locations and towns`}`)}
<p style="margin:0 0 12px">${e(towns.map(townText).join("; "))}</p>
<p style="margin:0 0 14px">You asked for these too. Your first page is free. ${towns.length === 1 ? "This one is" : "These are"} <b>${usdWhole(townPrice(towns.length).cents)}</b> for 12 months, paid once.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="border:3px solid ${INK};border-radius:10px"><a href="${d}/directory/towns?b=${slug}&amp;towns=${encodeURIComponent(towns.join("|"))}" style="display:block;padding:14px 12px;color:${INK};text-decoration:none;font-weight:bold;font-size:18px">Add ${towns.length === 1 ? "it" : "them"}</a></td></tr></table>` : ""}
${h("Free for your shop")}
${table([
    offer("diploma", `${d}/directory/certificate/${slug}`, "Your certificate", "Free", "", "Print it and hang it on your wall."),
    offer("sticker", `${dash}#kit`, "Window sticker", "Free", "", "Put it up, send us a photo and get one free article."),
  ])}
<p style="margin:22px 0 0;text-align:center;font-size:16px"><a href="${dash}" style="color:${INK};font-weight:bold">Edit my page or answer customers</a></p>
<p style="margin:4px 0 0;text-align:center;font-size:14px;color:${SOFT}">Link expired? <a href="${d}/directory/owner" style="color:${SOFT}">Get a new one</a></p>
${ownerOffers({ base: d, slug, spot, city, account: dash, website: preview || dash, welcome }).map((g) => h(e(g.title)) + table(g.items.map((o) => offer(o.img, o.href, o.title, o.price, o.per, e(o.text))))).join("")}
${guide ? `<p style="margin:20px 0 0;text-align:center">New: our <a href="${d}/guide/${guide.slug}" style="color:${INK}">${e(guide.name)} guide</a> for visitors and locals.</p>` : ""}
<p style="margin:20px 0 0;text-align:center"><a href="${d}/directory/for-owners" style="color:${INK};font-weight:bold">See everything</a> or reply to this email.</p>
${postal ? `<p style="margin:30px 0 0;text-align:center;font-size:12px;color:#666666">${e(site.name)}, ${e(postal)}<br>You get this because ${e(name)} was listed in our business directory with this email address.${unsub ? ` <a href="${unsub}" style="color:#666666">Unsubscribe</a>` : ""}</p>` : ""}
</div></div>`;
}
