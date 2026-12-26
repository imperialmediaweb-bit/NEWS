import type { SiteConfig } from "@/config/site-config";
import { PRODUCTS } from "@/lib/paid";
import { expressCodes } from "@/lib/deal-express";

/**
 * The first email a business owner gets once the listing is live: the free coupon first, then the
 * dashboard, the city guide (only where one exists) and a few paid offers, with today's prices.
 * Drawings are in public/email; everything still reads with images switched off.
 */
type Input = {
  site: SiteConfig; name: string; city: string; slug: string; dash: string; preview: string | null;
  guide?: { name: string; slug: string; hunt: boolean } | null; postal?: string; unsub?: string;
};
const e = (x: string) => String(x).replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);
const usd = (p: keyof typeof PRODUCTS) => `$${(PRODUCTS[p].cents / 100).toFixed(0)}`;
const INK = "#1d2430", SOFT = "#4a5160", SERIF = "Georgia,'Times New Roman',serif";

export function welcomeHtml({ site, name, city, slug, dash, preview, guide, postal, unsub }: Input) {
  const d = `https://${site.domain}`, acc = site.accent || "#b91c1c";
  const page = `${d}/directory/listing/${slug}`, coupon = `${d}/directory/deal?b=${slug}`, join = `${d}/directory/join?b=${slug}`;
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
<h2 style="font-family:${SERIF};font-size:28px;line-height:1.2;margin:30px 0 16px;text-align:center">Your first coupon is free</h2>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border:3px solid ${INK};border-radius:14px;background:#fff6e3">
<tr><td style="padding:22px 12px 22px 20px;vertical-align:middle">
<p style="margin:0;font-family:${SERIF};font-size:23px;line-height:1.2;font-weight:bold">${e(name)}</p>
<p style="margin:4px 0 14px;font-size:15px;color:${SOFT}">${e(city)}, ${e(site.state)}</p>
<span style="display:inline-block;background:${INK};color:#ffffff;border-radius:6px;padding:8px 14px;font-weight:bold;font-size:18px">${expressCodes(site.stateAbbr)[1]}</span>
</td><td width="116" align="center" bgcolor="#ffc83d" style="width:116px;padding:22px 8px;background:#ffc83d;border-left:3px dashed ${INK};border-radius:0 10px 10px 0;vertical-align:middle;font-weight:bold"><span style="font-size:48px;line-height:1">15%</span><br><span style="font-size:24px;line-height:1.2">off</span></td></tr></table>
<p style="margin:10px 0 18px;text-align:center;font-size:15px;color:${SOFT}">Example. You choose 10%, 15% or 25% off.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="${acc}" style="background:${acc};border-radius:10px"><a href="${coupon}" style="display:block;padding:18px 12px;color:#ffffff;text-decoration:none;font-weight:bold;font-size:20px">Make my free coupon</a></td></tr></table>
<p style="margin:10px 0 0;text-align:center;font-size:14px;color:${SOFT}">Use this same email address, then confirm by link.</p>
<p style="margin:22px 0 0;text-align:center;font-size:16px"><a href="${dash}" style="color:${INK};font-weight:bold">Edit my page or answer customers</a></p>
<p style="margin:4px 0 0;text-align:center;font-size:14px;color:${SOFT}">Link expired? <a href="${d}/directory/owner" style="color:${SOFT}">Get a new one</a></p>
${guide ? `${h(`Be in our ${e(guide.name)} guide`)}
<p style="margin:0"><a href="${d}/guide/${guide.slug}" style="color:${INK}">See the guide</a> for visitors and locals.</p>
${table([
    ...(guide.hunt ? [offer("coin", `${d}/guide/${guide.slug}/advertise?spot=stop`, "Coin hunt stop", usd("guide_stop"), "a month", "Players come to you for a coin.")] : []),
    offer("banner", `${d}/guide/${guide.slug}/advertise`, "Banner", usd("guide_banner_3"), "3 days", `Or 7 days for ${usd("guide_banner_7")}.`),
    offer("sponsor", `${d}/guide/${guide.slug}/advertise?spot=sponsor`, "Guide sponsor", usd("guide_sponsor"), "a month", "Only one business at a time."),
  ])}` : ""}
${h("Want more customers?")}
${table([
    offer("spotlight", join, "Business Spotlight", usd("spotlight"), "once", `Top of the ${e(city)} list for 12 months.`),
    offer("news", dash, "An article about you", "$29", "once", "First 7 days only, then $49."),
    offer("site", preview || dash, "Your own website", "$29", "a month", "The preview is free."),
    offer("pack", join, "Complete package", usd("spotlight_bundle"), "once", "Spotlight, homepage, plaque, coupon."),
  ])}
<p style="margin:20px 0 0;text-align:center"><a href="${d}/directory/for-owners" style="color:${INK};font-weight:bold">See everything</a> or reply to this email.</p>
${postal ? `<p style="margin:30px 0 0;text-align:center;font-size:12px;color:#666666">${e(site.name)}, ${e(postal)}<br>You get this because ${e(name)} was listed in our business guide with this email address.${unsub ? ` <a href="${unsub}" style="color:#666666">Unsubscribe</a>` : ""}</p>` : ""}
</div></div>`;
}
