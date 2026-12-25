import type { Metadata } from "next";
import pool from "@/lib/db";
import { siteFromHeaders } from "@/lib/topic-page";
import { qaSchema, qaSig } from "@/lib/business-qa";
import DirectoryNav from "@/components/directory/DirectoryNav";
import Footer from "@/components/Footer";
import { generateContent } from "@/data/generate-content";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Answer a customer's question", robots: { index: false } };

export default async function AnswerPage({ searchParams }: { searchParams: { q?: string; s?: string } }) {
  const site = siteFromHeaders();
  const id = Number(searchParams.q), ok = !!id && searchParams.s === qaSig(id);
  await qaSchema();
  const { rows } = ok ? await pool.query(`SELECT q.question, q.answer, q.status, b.name FROM business_questions q JOIN businesses b ON b.id = q.business_id WHERE q.id = $1`, [id]) : { rows: [] };
  const q = rows[0];
  return (
    <>
      <DirectoryNav site={site} />
      <main className="mx-auto max-w-[640px] px-4 py-12">
        {!q ? <p className="text-[17px]">This link is not valid any more.</p> : (
          <>
            <p className="text-[13px] font-black uppercase tracking-[.2em] text-gray-500">{q.name}</p>
            <h1 className="mt-2 font-serif text-[30px] font-black leading-tight">“{q.question}”</h1>
            <form action="/api/directory/answer" method="post" className="mt-6 space-y-3">
              <input type="hidden" name="q" value={id} /><input type="hidden" name="s" value={searchParams.s} />
              <label className="block text-[14px] font-bold">Your answer (shown publicly under the question)
                <textarea name="answer" required minLength={2} maxLength={1200} rows={5} defaultValue={q.answer || ""} className="mt-1 w-full rounded-lg border border-gray-300 p-3 text-[16px]" />
              </label>
              <button className="w-full rounded-full bg-gray-900 px-6 py-3.5 text-[16px] font-black text-white">Publish answer</button>
            </form>
            <form action="/api/directory/answer" method="post" className="mt-3 text-center">
              <input type="hidden" name="q" value={id} /><input type="hidden" name="s" value={searchParams.s} /><input type="hidden" name="remove" value="1" />
              <button className="text-[14px] text-gray-500 underline">Remove this question instead</button>
            </form>
          </>
        )}
      </main>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
