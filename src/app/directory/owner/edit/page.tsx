import type { Metadata } from "next";
import { redirect } from "next/navigation";
import pool from "@/lib/db";
import { siteFromHeaders } from "@/lib/topic-page";
import { ownerBusinesses } from "@/lib/directory-owner";
import { mockupOf } from "@/config/design-cfg";
import { generateContent } from "@/data/generate-content";
import DirectoryNav from "@/components/directory/DirectoryNav";
import EditListing from "@/components/directory/EditListing";
import Footer from "@/components/Footer";

/** A signed-in owner corrects their own page. ?c= opens it with the details they sent from the "add your business" form. */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Edit your page", robots: { index: false, follow: false }, referrer: "no-referrer" };

const KEYS = ["name", "category", "city", "address", "zip", "phone", "website", "hours", "description", "facebook", "instagram"];

export default async function Edit({ searchParams }: { searchParams: { t?: string; b?: string; c?: string } }) {
  const site = siteFromHeaders();
  const own = searchParams.t ? await ownerBusinesses(searchParams.t, site.slug) : null;
  const b = own?.businesses.find((x: { slug: string }) => x.slug === searchParams.b);
  if (!own || !b) redirect(searchParams.t ? `/directory/owner?t=${encodeURIComponent(searchParams.t)}` : "/directory/owner");
  const draft = Number(searchParams.c)
    ? (await pool.query(`SELECT data FROM business_claims WHERE id = $1 AND business_id = $2 AND lower(email) = $3`, [Number(searchParams.c), b.id, own.email])).rows[0]?.data as Record<string, string> | undefined
    : undefined;
  const initial = Object.fromEntries(KEYS.map((k) => [k, String((draft && k in draft ? draft[k] : b[k]) || "")]));
  const acc = mockupOf(site.slug)?.acc || site.accent || "#b91c1c";
  return (
    <>
      <DirectoryNav site={site} />
      <main className="bg-[#f6f5f1] px-4 py-10">
        <div className="mx-auto max-w-[760px]">
          <a href={`/directory/owner?t=${encodeURIComponent(searchParams.t || "")}`} className="text-[15px] font-bold underline underline-offset-4">Back to your dashboard</a>
          <h1 className="pf-display mt-4 text-[34px] font-black leading-[1.08] md:text-[44px]">Edit {b.name}</h1>
          <p className="mt-2 text-[17px] text-gray-700">{draft ? "These are the details you just sent. Check them and save." : "Change anything below and save. It shows on your page right away."}</p>
          <EditListing token={searchParams.t || ""} businessId={b.id} slug={b.slug} initial={initial} hidden={!initial.address && b.lat == null} live={b.status === "active"} acc={acc} />
        </div>
      </main>
      <Footer site={site} about={generateContent(site).footerAbout} />
    </>
  );
}
