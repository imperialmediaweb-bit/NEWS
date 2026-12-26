import { termFields } from "@/lib/yearly";
import { NextRequest, NextResponse } from "next/server";
import { getSiteByDomain } from "@/config/sites";
import { stripe } from "@/lib/paid";
import { agencyPlan } from "@/lib/agency-plans";

/** Agency plan form → Stripe Checkout (by the month or by the year). A plain form post, answered with a redirect. */
export const dynamic = "force-dynamic";

const clean = (v: FormDataEntryValue | null, n: number) => String(v || "").replace(/\s+/g, " ").trim().slice(0, n);

export async function POST(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  if (!site) return NextResponse.json({ error: "Unknown site" }, { status: 400 });
  const form = await req.formData();
  const plan = agencyPlan(clean(form.get("plan"), 20));
  const email = clean(form.get("email"), 200).toLowerCase();
  const agency = clean(form.get("agency"), 120);
  const isPack = !!plan?.pack;
  const back = `https://${site.domain}/${isPack ? (plan?.sponsored ? "sponsored-posts" : "press-release") : "agency-plans"}`;
  if (!plan || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !agency) return NextResponse.redirect(isPack ? `${back}?packerror=1#packs` : `${back}?error=1#plans`, 303);
  if (!process.env.STRIPE_SECRET_KEY) return NextResponse.redirect(isPack ? `${back}?packerror=1#packs` : `${back}?error=1#plans`, 303);
  const meta = { kind: isPack ? "agency_pack" : "agency_plan", plan: plan.id, agency, site: site.slug };
  const session = await stripe<{ url: string }>("checkout/sessions", isPack ? {
    mode: "payment",
    customer_email: email,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][unit_amount]": String(plan.cents),
    "line_items[0][price_data][product_data][name]": `${plan.name}: ${plan.short} — ${site.name}`,
    ...Object.fromEntries(Object.entries(meta).map(([k, v]) => [`metadata[${k}]`, v])),
    success_url: `${back}?pack=1#packs`,
    cancel_url: `${back}?cancelled=1#packs`,
  } : {
    mode: "subscription",
    customer_email: email,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "usd",
    ...termFields(plan.cents, clean(form.get("term"), 5) === "year"),
    "line_items[0][price_data][product_data][name]": `${plan.name}: ${plan.short} — Express News Network`,
    ...Object.fromEntries(Object.entries(meta).flatMap(([k, v]) => [[`metadata[${k}]`, v], [`subscription_data[metadata][${k}]`, v]])),
    success_url: `${back}?paid=1`,
    cancel_url: `${back}?cancelled=1#plans`,
  }).catch(() => null);
  if (!session?.url) return NextResponse.redirect(isPack ? `${back}?packerror=1#packs` : `${back}?error=1#plans`, 303);
  return NextResponse.redirect(session.url, 303);
}
