import { yearCents } from "@/lib/yearly";

/**
 * Every offer for business owners, in one place, with today's prices (env overrides).
 * Used by the directory home, the "For business owners" page, the owner dashboard
 * and the emails, so a price or a name changes everywhere at once.
 */
const c = (env: string | undefined, d: number) => Number(env || d);
export const usd = (cents: number) => `$${(cents / 100).toFixed(0)}`;

export type Offer = { id: string; name: string; cents: number; per: "month" | "year" | "once"; blurb: string; href: string; group: "plan" | "news" | "extra"; featured?: boolean; save?: number; yearCents?: number };

export function catalog(siteName = "the paper"): Offer[] {
  const pro = c(process.env.PRICE_VERIFIED_PRO_CENTS, 900), ai = c(process.env.PRICE_AI_ASSISTANT_CENTS, 900), both = c(process.env.PRICE_PRO_AI_BUNDLE_CENTS, 1500);
  return [
    { id: "spotlight", group: "plan", featured: true, name: "Business Spotlight", cents: c(process.env.PRICE_SPOTLIGHT_CENTS, 4900), per: "year", href: "/directory/join", blurb: "First in your town's category for 12 months, a ★ Featured badge and a profile article in the paper." },
    { id: "spotlight_home", group: "plan", name: "Spotlight + Homepage", cents: c(process.env.PRICE_SPOTLIGHT_HOME_CENTS, 14900), per: "year", href: "/directory/join", blurb: `Everything in Spotlight, plus 7 days on the ${siteName} homepage.` },
    { id: "dir_banner", group: "extra", name: "Banner in the business guide", cents: c(process.env.PRICE_DIR_BANNER_7_CENTS, 3900), per: "once", href: "/directory/owner", blurb: "A sponsored banner on the guide's pages for your town (never next to competitors): 3 days $19 or 7 days $39. Spotlight includes 7 days." },
    { id: "spotlight_bundle", group: "plan", name: "Complete package", cents: c(process.env.PRICE_SPOTLIGHT_BUNDLE_CENTS, 19900), per: "year", href: "/directory/join", blurb: `Spotlight with 7 days on the ${siteName} homepage, a Readers' Choice award plaque with badge, and a coupon with your own code. One payment, save $18.` },
    { id: "pro_ai", group: "plan", featured: true, name: "Pro + AI Assistant", cents: both, per: "month", save: pro + ai - both, href: "/directory/owner", blurb: "A ✓ Verified mark, a full profile, a “Book online” button, ready-written review replies, and an AI assistant that answers customers 24/7 and takes bookings synced with your calendar." },
    { id: "pro", group: "plan", name: "Verified Pro", cents: pro, per: "month", href: "/directory/owner", blurb: "A ✓ Verified mark, a full profile (services, prices, team), a “Book online” button and ready-written review replies." },
    { id: "ai", group: "plan", name: "AI Assistant", cents: ai, per: "month", href: "/directory/owner", blurb: "Answers your customers 24/7 in English and Spanish, on your listing and your own website, and takes appointment requests." },
    { id: "site", group: "plan", name: "Business website", cents: c(process.env.PRICE_SITE_MONTH_CENTS, 2900), per: "month", yearCents: c(process.env.PRICE_SITE_YEAR_CENTS, 24900), href: "/directory/owner", blurb: "Your own website, built for you from your page, with a monthly article in the paper. See it free before you pay. The first month is $9." },
    { id: "premium", group: "plan", name: "Website + first in town", cents: c(process.env.PRICE_PREMIUM_MONTH_CENTS, 5900), per: "month", yearCents: c(process.env.PRICE_PREMIUM_YEAR_CENTS, 53100), href: "/directory/owner", blurb: "The business website, and your business first in its city list while you are subscribed. The first month is $9." },
    { id: "interview", group: "news", name: "Meet the Owner interview", cents: c(process.env.PRICE_OWNER_INTERVIEW_CENTS, 7900), per: "once", href: "/meet-the-owner", blurb: "A feature on you and your business in the paper. Answer the questions by voice if you like." },
    { id: "sponsored", group: "news", name: "Sponsored article", cents: c(process.env.PRICE_SPONSORED_CENTS, 4900), per: "once", href: "/sponsored-posts", blurb: `Your own story in ${siteName}, clearly labelled, live in about 30 minutes.` },
    { id: "press", group: "news", name: "Press release", cents: c(process.env.PRICE_PRESS_RELEASE_CENTS, 4900), per: "once", href: "/press-release", blurb: `Your news in ${siteName}: a new service, an award, an event.` },
    { id: "opening", group: "news", name: "Grand Opening announcement", cents: c(process.env.PRICE_GRAND_OPENING_CENTS, 3900), per: "once", href: "/grand-opening", blurb: "For a new business or a new location." },
    { id: "deal", group: "extra", name: "Deal or coupon", cents: c(process.env.PRICE_DEAL_CENTS, 1900), per: "once", href: "/directory/deal", blurb: "Your own coupon code, up to 30 days, with a printable coupon. Coupons with our EXPRESS codes are free for confirmed owners." },
    { id: "photos", group: "extra", name: "AI Photo Pack", cents: c(process.env.PRICE_PHOTO_PACK_CENTS, 1900), per: "once", href: "/directory/owner#photo-pack", blurb: "A Facebook cover, an Instagram post, a Google Business post and a Zoom background made for your business." },
  ];
}
export const priceLabel = (o: Offer) => `${usd(o.cents)}${o.per === "month" ? "/month" : o.per === "year" ? "/year" : ""}`;

/** The price of a monthly plan paid for a year at once. */
export const yearLabel = (o: Offer) => (o.per === "month" ? `${usd(o.yearCents || yearCents(o.cents))} a year` : "");

/** What every owner gets for free. */
export const FREE_ITEMS = [
  "Your page with hours, phone, photos, a map and reader reviews",
  "Messages and quote requests from customers, straight to your email",
  "The “Ask AI” box that answers customers' questions from your listing",
  "Your marketing kit, in the paper's colors: window, door and car stickers, a counter card, thank-you cards with a QR code, a framed certificate, a “Review us” sign, a social post, an email signature, a website badge and a live reviews box",
  "One free article about your business when you display the sticker or badge",
  "A place in Readers' Choice, our yearly vote",
  "A free coupon with an Express code (EXPRESS10, 15 or 25), online and printable with a QR code",
];
