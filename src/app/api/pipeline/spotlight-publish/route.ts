import { NextRequest, NextResponse } from "next/server";
import { ensurePaidTable } from "@/lib/paid";
import { autoPublishSpotlights, sendDeliveryReports } from "@/lib/paid-publish";
import { writeMonthlyArticles } from "@/lib/monthly-article";
import { sendMonthlyReports } from "@/lib/monthly-report";
import { sendOwnerDrip } from "@/lib/owner-drip";
import { sendOwnerMonthly } from "@/lib/owner-monthly";
import { sendAgencyReminders } from "@/lib/agency-plans";
import { sendCartReminders } from "@/lib/cart-recovery";
import { publishDataStories } from "@/lib/data-stories";
import { sendNomineeEmails } from "@/lib/readers-choice";
import { sendBizAlerts } from "@/lib/biz-alerts";
import { assistantFollowups } from "@/lib/ai-assistant";
import { publishBusinessOfWeek } from "@/lib/business-of-week";
import { sendInvites } from "@/lib/invite";
import { autoReviewClaims } from "@/lib/auto-approve";
import { indexListingsTick } from "@/lib/listing-index";

/** Cron: write the monthly articles of live websites; publish Spotlight profiles and monthly articles when due (unless declined in /admin/paid). */
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("key") || req.headers.get("authorization")?.replace("Bearer ", "");
  if (!process.env.CRON_SECRET || token !== process.env.CRON_SECRET) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await ensurePaidTable();
  // listings and claims that check out are approved; repeats are dropped
  const review = await autoReviewClaims().catch((e) => ({ error: String(e) }));
  // businesses that asked for many towns: one page free, one email with the price of the others
  const offers = await (await import("@/lib/town-offers")).townOffersTick().catch((e) => ({ error: String(e) }));
  // monthly articles for live websites are written first, then everything due goes live
  const written = await writeMonthlyArticles().catch(() => 0);
  const published = await autoPublishSpotlights();
  const reports = await sendMonthlyReports().catch(() => 0);
  // follow-ups to free owners: off until NEWSLETTER_POSTAL_ADDRESS is set
  const followups = await sendOwnerDrip().catch(() => 0);
  // one reminder for orders filled in but not paid (1-48 h old)
  await (await import("@/lib/abandoned-orders")).remindAbandoned().catch(() => 0);
  // "this month in your field": at most monthly, only when something happened
  const monthly = await sendOwnerMonthly().catch(() => 0);
  // invitations to imported businesses: INVITES_PER_DAY a day (default 5)
  const invites = await sendInvites().catch((e) => ({ error: String(e) }));
  // imported listings let into Google little by little, with a factual summary
  const indexed = await indexListingsTick().catch(() => 0);
  const deliveryReports = await sendDeliveryReports().catch(() => 0);
  // agencies with articles left in the last days of the month (they don't carry over)
  const agencyReminders = await sendAgencyReminders().catch(() => 0);
  // one reminder, 24h after an unfinished checkout
  // paid pages in more towns: expired ones leave, edits reach the copies
  await (await import("@/lib/extra-towns")).extraTownsTick().catch((e) => console.error("[extra-towns]", e));
  const cartReminders = await sendCartReminders().catch(() => 0);
  // one original story a week per paper, counted from our own directory data
  const dataStories = await publishDataStories().catch(() => 0);
  // Readers' Choice: one 'you're nominated' email per listed owner
  const nominees = await sendNomineeEmails().catch(() => 0);
  // readers who follow a business: new deals and news, at most daily
  const alerts = await sendBizAlerts().catch(() => 0);
  // AI Assistant: reminder the day before, review request the day after, weekly owner report
  const assistant = await assistantFollowups().catch(() => 0);
  // one Business of the Week story per paper per week, from owner-confirmed listings
  const businessOfWeek = await publishBusinessOfWeek().catch(() => 0);
  // the nationwide offer now rides in the 'it's live' email; no separate email
  const upgradeOffers = 0;
  return NextResponse.json({ offers, review, written, published, reports, followups, monthly, invites, indexed, deliveryReports, upgradeOffers, agencyReminders, cartReminders, dataStories, nominees, alerts, assistant, businessOfWeek });
}
