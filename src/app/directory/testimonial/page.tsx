import DirectoryNav from "@/components/directory/DirectoryNav";
import type { Metadata } from "next";
import pool from "@/lib/db";
import { siteFromHeaders } from "@/lib/topic-page";
import { testimonialSig } from "@/lib/guide-testimonials";
import VoiceTextarea from "@/components/VoiceTextarea";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";

/** The owner's answer to "has the guide helped you?", from the signed link in the email. */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Share your experience", robots: { index: false, follow: false } };

export default async function TestimonialPage({ searchParams }: { searchParams: { b?: string; s?: string; sent?: string; error?: string } }) {
  const site = siteFromHeaders();
  const id = Number(searchParams.b);
  const ok = !!id && searchParams.s === testimonialSig(id);
  const biz = ok ? (await pool.query<{ name: string; city: string }>(`SELECT name, city FROM businesses WHERE id = $1`, [id]).catch(() => ({ rows: [] as { name: string; city: string }[] }))).rows[0] : null;
  const input = "mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-[16px]";
  return (
    <>
      <Header site={site} />
      <DirectoryNav site={site} />
      <main className="mx-auto max-w-[640px] px-4 py-10">
        {!biz ? <><h1 className="text-[28px] font-black">Link not valid</h1><p className="mt-3">Please open the link from our email.</p></>
        : searchParams.sent ? <><h1 className="text-[28px] font-black">Thank you!</h1><p className="mt-3 text-[17px]">We read every answer. If you allowed it, it may appear on {site.name} after a quick check.</p></>
        : (
          <>
            <h1 className="text-[30px] font-black leading-tight">Has the {site.state} Business Guide helped {biz.name}?</h1>
            <p className="mt-3 text-[16.5px] text-gray-700">Two or three sentences in your own words: how customers found you, what changed, or what we could do better. Honest is best, good or bad. There is nothing to buy.</p>
            {searchParams.error && <p className="mt-4 rounded bg-red-50 p-3 text-red-800">Please write at least a sentence (20 characters or more), without links.</p>}
            <form method="post" action="/api/directory/testimonial" className="mt-6 space-y-4 rounded-2xl bg-white p-5 ring-1 ring-black/10">
              <input type="hidden" name="b" value={id} /><input type="hidden" name="s" value={searchParams.s} />
              <label className="block text-[14px] font-semibold">How would you rate the guide?
                <select name="rating" defaultValue="" className={input}><option value="">No rating</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)} ({n})</option>)}</select>
              </label>
              <label className="block text-[14px] font-semibold">Your experience <span className="font-normal text-gray-500">(type, or tap the microphone and just talk)</span><VoiceTextarea name="body" minLength={20} maxLength={800} rows={5} className={input} /></label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-[14px] font-semibold">Your name<input name="name" required maxLength={80} className={input} /></label>
                <label className="block text-[14px] font-semibold">Your role (optional)<input name="role" maxLength={80} placeholder="Owner" className={input} /></label>
              </div>
              <label className="flex items-start gap-2 text-[15px]"><input type="checkbox" name="consent" className="mt-1" /><span>{site.name} may publish my words with my first name, role and business name.</span></label>
              <button className="rounded-full px-6 py-3 text-[16px] font-black text-white" style={{ background: site.accent || "#b91c1c" }}>Send</button>
            </form>
          </>
        )}
      </main>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
