import { ownerOffers, type OwnerOffer } from "@/lib/owner-offers";

/** Top of the owner dashboard: what is free first, then every offer with its price. Same list as the welcome email. */
export default function OfferBoard({ slug, city, acc, articleUsed }: { slug: string; city: string; acc: string; articleUsed: boolean }) {
  const free: OwnerOffer[] = [
    { img: "coupon", href: `/directory/deal?b=${slug}`, title: "Your coupon", price: "Free", per: "", text: "You offer a discount, customers show the code." },
    { img: "diploma", href: `/directory/certificate/${slug}`, title: "Your certificate", price: "Free", per: "", text: "Print it and hang it on your wall." },
    { img: "sticker", href: "#kit", title: "Window sticker", price: "Free", per: "", text: articleUsed ? "Print it for your door or window." : "Put it up, send us a photo and get one free article." },
  ];
  const groups = [{ title: "Free for you", items: free }, ...ownerOffers({ base: "", slug, city, account: "#article", website: "#site" })];
  return (
    <div className="mt-5 space-y-5">
      {groups.map((g, n) => (
        <div key={g.title} className="rounded-3xl bg-white p-5 shadow-[0_20px_50px_-30px_rgba(0,0,0,.3)] ring-1 ring-black/5 md:p-7">
          <h3 className="pf-display text-[23px] font-black leading-tight">{g.title}</h3>
          <ul className="mt-2 grid md:grid-cols-2 md:gap-x-8">
            {g.items.map((o) => (
              <li key={o.title} className="border-t border-black/10">
                <a href={o.href} className="flex items-center gap-3 py-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/email/${o.img}.png`} alt="" width={52} height={52} className="shrink-0" />
                  <span className="min-w-0 flex-1"><b className="block text-[16px] leading-snug underline underline-offset-2">{o.title}</b><span className="block text-[14px] leading-snug text-gray-600">{o.text}</span></span>
                  <span className="shrink-0 text-right text-[18px] font-black leading-tight" style={n === 0 ? { color: acc } : undefined}>{o.price}{o.per && <span className="block text-[13px] font-normal text-gray-600">{o.per}</span>}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
