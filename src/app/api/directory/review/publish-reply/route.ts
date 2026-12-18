import { NextRequest, NextResponse } from "next/server";
import { publishDraft } from "@/lib/review-reply-ai";

/** Emailed one-click link: publish the AI-drafted owner reply. */
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const slug = await publishDraft(req.nextUrl.searchParams.get("t") || "").catch(() => undefined);
  const host = (req.headers.get("host") || "").split(":")[0];
  return NextResponse.redirect(new URL(slug ? `/directory/listing/${slug}?replied=1#reviews` : "/directory", `https://${host}`));
}
