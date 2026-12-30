import { ownerOffers, type OwnerOffer } from "@/lib/owner-offers";

/** Top of the owner dashboard: what is free first, then every offer with its price. Same list as the welcome email. */
export default function OfferBoard({ name, state, code, slug, spot, city, acc, articleUsed, welcome }: { name: string; state: string; code: string; slug: string; spot?: string; city: string; acc: string; articleUsed: boolean; welcome: boolean }) {
  const free: OwnerOffer[] = [
    { img: "diploma", href: `/directory/certificate/${slug}`, title: "Your certificate", price: "Free", per: "", text: "Print it and hang it on your wall." },
    { img: "sticker", href: "#kit", title: "Window sticker", price: "Free", per: "", text: articleUsed ? "Print it for your door or window." : "Put it up, send us a photo and get one free article." },
  ];
  const groups = [{ title: "Free for you", items: free }, ...ownerOffers({ base: "", slug, spot, city, account: "#article", website: "#site", welcome })];
  return (
    <div className="mt-5 space-y-5">
      {groups.map((g, n) => (
        <div key={g.title} className="rounded-3xl bg-white p-5 shadow-[0_20px_50px_-30px_rgba(0,0,0,.3)] ring-1 ring-black/5 md:p-7">
          <h3 className="pf-display text-[23px] font-black leading-tight">{g.title}</h3>
          {n === 0 && (
            <div className="mb-5 mt-3 md:flex md:items-center md:gap-8">
              <div className="flex overflow-hidden rounded-[14px] border-[3px] border-[#1d2430] bg-[#fff6e3] text-[#1d2430] md:w-1/2">
                <div className="min-w-0 flex-1 p-4">
                  <p className="pf-display break-words text-[21px] font-black leading-tight">{name}</p>
                  <p className="text-[14px] text-[#4a5160]">{city}, {state}</p>
                  <p className="mt-3 inline-block rounded-md bg-[#1d2430] px-3 py-1.5 text-[16px] font-bold text-white">{code}</p>
                </div>
                <div className="grid w-[104px] shrink-0 place-content-center border-l-[3px] border-dashed border-[#1d2430] bg-[#ffc83d] text-center font-black"><span className="text-[40px] leading-none">15%</span><span className="text-[20px] leading-tight">off</span></div>
              </div>
              <div className="mt-3 md:mt-0 md:w-1/2">
                <p className="text-[15px] text-gray-700">You offer a discount, customers show you the code. You choose 10%, 15% or 25%.</p>
                <a href={`/directory/deal?b=${slug}`} className="mt-3 block rounded-2xl px-5 py-3.5 text-center text-[17px] font-black text-white" style={{ background: acc }}>Make my free coupon</a>
              </div>
            </div>
          )}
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
