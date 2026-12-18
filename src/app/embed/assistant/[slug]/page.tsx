import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { siteFromHeaders } from "@/lib/topic-page";
import { getBusiness } from "@/lib/directory";
import { mockupOf } from "@/config/design-cfg";
import { aiSchema, cleanServices } from "@/lib/ai-assistant";
import AssistantChat from "@/components/directory/AssistantChat";

/** The AI Assistant on its own page: opened from the listing, or inside an iframe on the owner's website. */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AssistantEmbed({ params, searchParams }: { params: { slug: string }; searchParams: { book?: string } }) {
  const site = siteFromHeaders();
  await aiSchema();
  const b = await getBusiness(site.slug, params.slug) as (Awaited<ReturnType<typeof getBusiness>> & { ai_status?: string | null; ai_services?: unknown; ai_greeting?: string | null; owner_email?: string | null }) | null;
  if (!b || b.ai_status !== "active") notFound();
  const m = mockupOf(site.slug);
  return (
    <div className="h-screen">
      <style dangerouslySetInnerHTML={{ __html: "body{margin:0;background:#fff} body>header,body>footer,nav,[class*=cookie],[id*=cookie]{display:none!important}" }} />
      <AssistantChat slug={b.slug} name={b.name} acc={m?.acc || "#b91c1c"} ink={m?.ink || "#14213d"} siteName={site.name}
        greeting={b.ai_greeting || `Hi! I'm the assistant of ${b.name}. Ask me anything${b.hours ? ", or book an appointment" : ""}.`}
        services={cleanServices(b.ai_services)} bookable={!!(b.hours && b.claimed && b.owner_email)} startBooking={searchParams.book === "1"} />
    </div>
  );
}
