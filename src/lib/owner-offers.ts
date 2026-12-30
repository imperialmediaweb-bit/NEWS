import { PRODUCTS } from "@/lib/paid";
import { TOWN_PACKS, usdWhole } from "@/lib/town-packs";

/** Every offer for a listed business, with today's prices. One list for the welcome email and the owner dashboard. */
export type OwnerOffer = { img: string; href: string; title: string; price: string; per: string; text: string };
const usd = (p: keyof typeof PRODUCTS) => `$${(PRODUCTS[p].cents / 100).toFixed(0)}`;

/** `welcome`: the $29 first article still holds for this owner (welcomeEligible in lib/owner-agent.ts). `account` and `website` are where the drafted article and the website preview open (a signed link in the email, an anchor in the dashboard). */
export function ownerOffers(o: { base: string; slug: string; spot?: string; city: string; account: string; website: string; welcome: boolean }): { title: string; items: OwnerOffer[] }[] {
  const join = o.spot ? `${o.base}${o.spot}` : `${o.base}/directory/join?b=${o.slug}`; // spot: the signed personal offer (offerPath)
  return [
    { title: "Be in the newspaper", items: [
      { img: "news", href: o.account, title: "An article about you", price: o.welcome ? "$29" : usd("press_release"), per: "once", text: o.welcome ? "First 7 days only, then $49." : "Written for you. Read it free first." },
      { img: "press", href: `${o.base}/press-release`, title: "Your news", price: usd("press_release"), per: "once", text: "A new service, an award, an event." },
      { img: "owner", href: `${o.base}/meet-the-owner?b=${o.slug}`, title: "Meet the Owner", price: usd("owner_interview"), per: "once", text: "An interview with you, with your photo." },
      { img: "opening", href: `${o.base}/grand-opening?b=${o.slug}`, title: "Grand opening", price: usd("grand_opening"), per: "once", text: "For a new shop or location." },
      { img: "usa", href: `${o.base}/all-50-states`, title: "All of America", price: "$149", per: "once", text: "Your news on all 49 state news sites." },
    ] },
    { title: "Get more customers", items: [
      { img: "spotlight", href: join, title: "Business Spotlight", price: usd("spotlight"), per: "once", text: `Top of the ${o.city} list for 12 months.` },
      { img: "towns", href: `${o.base}/directory/towns?b=${o.slug}`, title: "More locations and towns", price: usdWhole(TOWN_PACKS[0].cents), per: "each", text: `A page for each, 12 months. 5 for ${usdWhole(TOWN_PACKS[1].cents)}.` },
      { img: "home", href: join, title: "Spotlight and homepage", price: usd("spotlight_home"), per: "once", text: "Also 7 days on our homepage." },
      { img: "pack", href: join, title: "Complete package", price: usd("spotlight_bundle"), per: "once", text: "Spotlight, homepage, plaque, coupon." },
      { img: "banner", href: `${o.base}/directory/banner?b=${o.slug}`, title: "Banner", price: usd("dir_banner_3"), per: "3 days", text: `Or 7 days for ${usd("dir_banner_7")}.` },
      { img: "tag", href: `${o.base}/directory/deal?b=${o.slug}`, title: "Coupon with your own code", price: usd("deal"), per: "once", text: "Up to 30 days." },
      { img: "site", href: o.website, title: "Your own website", price: "$29", per: "a month", text: "The preview is free." },
    ] },
  ];
}
