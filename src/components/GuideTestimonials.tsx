import { approvedTestimonials } from "@/lib/guide-testimonials";

/** What owners say about the business guide (approved, given with consent). Renders nothing until there are some. */
export default async function GuideTestimonials({ siteSlug, title = "What business owners say about the guide" }: { siteSlug: string; title?: string }) {
  const list = await approvedTestimonials(siteSlug, 6);
  if (!list.length) return null;
  return (
    <section className="mt-10">
      <h2 className="text-[24px] font-black">{title}</h2>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {list.map((t) => (
          <figure key={t.id} className="rounded-2xl bg-white p-5 ring-1 ring-black/10">
            {t.rating && <p className="text-[18px] text-amber-500" aria-label={`${t.rating} out of 5`}>{"★".repeat(t.rating)}<span className="text-gray-300">{"★".repeat(5 - t.rating)}</span></p>}
            <blockquote className="mt-1 text-[16px] leading-relaxed">“{t.body}”</blockquote>
            <figcaption className="mt-3 text-[14px] text-gray-600"><b>{t.name}</b>{t.role ? `, ${t.role}` : ""} · {t.business}, {t.city}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
