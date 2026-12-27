import { importCj } from "@/lib/cj";
import { NextRequest, NextResponse } from "next/server";
import { isPublishingHours, STATE_BATCHES } from "@/config/feeds";
import { isPipelineEnabled } from "@/lib/pipeline/scheduler";
import { claimJob } from "@/lib/pipeline/jobs";
import { hasCloudflareCredentials } from "@/lib/cloudflare";
import { hasGscCredentials } from "@/lib/gsc";

/**
 * 5 batches × 24 minutes = every state group is fetched once every 2 hours,
 * matching the old cadence.
 */
const FETCH_INTERVAL_SECONDS = 24 * 60;

function authCheck(req: NextRequest): boolean {
  const token =
    req.headers.get("authorization")?.replace("Bearer ", "") ||
    req.nextUrl.searchParams.get("key");
  return token === process.env.CRON_SECRET;
}

/**
 * Unified cron endpoint — orchestrates the entire pipeline.
 * Call every 5 minutes from a single external trigger.
 *
 * IMPORTANT: Uses fire-and-forget for long-running tasks (fetch/rewrite)
 * so the response returns fast (under 5s) and cron-job.org doesn't timeout.
 */
export async function POST(req: NextRequest) {
  if (!authCheck(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!(await isPipelineEnabled())) {
    return NextResponse.json({ message: "Pipeline disabled" });
  }

  const now = new Date();
  const actions: string[] = [];
  const baseUrl = getBaseUrl(req);
  const secret = process.env.CRON_SECRET || "";

  // Manual test override: runs fetch+rewrite immediately, ignoring both the
  // publishing-hours window and the job intervals. Lets you verify the
  // pipeline from a browser. ?force=1 uses batch 0; ?force=3 uses batch 3.
  const forceParam = req.nextUrl.searchParams.get("force");
  if (forceParam) {
    const batch = Math.min(4, Math.max(0, parseInt(forceParam, 10) || 0));
    fireAndForget(baseUrl, "pipeline/fetch", { batch }, secret);
    fireAndForget(baseUrl, "pipeline/rewrite", { batchSize: 10 }, secret);
    return NextResponse.json({
      ok: true,
      forced: true,
      time: now.toISOString(),
      triggered: [`fetch_batch_${batch}`, "rewrite"],
      note: "Forced fetch+rewrite dispatched. Check article count in ~1-2 min.",
    });
  }

  if (isPublishingHours()) {
    // ─── Fetch RSS: one batch at a time, rotating ───
    // Each claim advances to the next batch, so all five states groups get
    // their turn no matter what minute the trigger happens to fire on. Five
    // batches at 24 minutes apart means each batch is fetched every 2 hours,
    // the same cadence as before.
    const fetchClaim = await claimJob("fetch", FETCH_INTERVAL_SECONDS);
    if (fetchClaim.claimed) {
      const batchIndex = fetchClaim.runCount % STATE_BATCHES.length;
      // How many full rotations we've done — used to advance the starting
      // state inside the batch, so a run that runs out of time doesn't skip
      // the same tail every time.
      const rotate = Math.floor(fetchClaim.runCount / STATE_BATCHES.length);
      fireAndForget(baseUrl, "pipeline/fetch", { batch: batchIndex, rotate }, secret);
      actions.push(`fetch_batch_${batchIndex}`);
    }

    // ─── Rewrite: every 5 min ───
    // 10 a run every 15 minutes left 7,000 stories queued while every site
    // published under 12 a day; each run claims its items, so runs can overlap.
    if ((await claimJob("rewrite", 5 * 60)).claimed) {
      fireAndForget(baseUrl, "pipeline/rewrite", { batchSize: 10 }, secret);
      actions.push("rewrite");
    }
  } else {
    actions.push("outside_publishing_hours");
  }

  // ─── IndexNow + search engine submission: every 2h ───
  if ((await claimJob("notify", 2 * 60 * 60)).claimed) {
    fireAndForget(baseUrl, "pipeline/notify", {}, secret);
    actions.push("notify");
  }

  // ─── Facebook: post the newest article to each page's own slot ───
  //
  // The route was written, complete with posting hours, a per-page hourly
  // quota and an anti-ban stagger, and then nothing ever called it. Fifty
  // pages were connected in May and have posted nothing since.
  //
  // Claimed on every tick rather than every five minutes, which looks
  // wasteful and is not. The route splits the hour into twelve five-minute
  // slots and serves only the pages whose hash lands in the current one, so
  // it has to be running when each slot comes round. The ticker fires every
  // two minutes, so a five-minute claim would actually land every six and
  // drift straight past two slots an hour — those pages would silently post
  // less than the rest. Running every tick visits each slot two or three
  // times, and the route's own one-per-hour quota is what stops a page
  // posting twice. The cost is a query over ~4 pages.
  // Off unless FB_AUTOPOST=1 on Railway. From 25 October it posted ~9 a day
  // per page as photo + link in the first comment from an account also used
  // in another country; Meta invalidated the session the first day, blocked
  // it as spam on the 28th and restricted the pages, and it then kept trying
  // ~100 times a day for a week. Switched off on 22 November.
  if (process.env.FB_AUTOPOST === "1" && (await claimJob("facebook_post", 110)).claimed) {
    fireAndForgetGet(baseUrl, "cron/facebook-post", secret);
    actions.push("facebook_post");
  }

  // ─── Facebook reels: make or post at most one; does nothing until switched on in /admin/reels ───
  if ((await claimJob("reels", 20 * 60)).claimed) {
    fireAndForgetGet(baseUrl, "cron/reels", secret);
    actions.push("reels");
  }

  // ─── Google News per state: every 30 min, five states at a time ───
  // The searches the Romanian Expres network runs per county: each state's
  // cities, politics, business, sports and life, resolved to the publisher
  // (api/pipeline/gnews). Ten slots, so each state comes round every five
  // hours. Off with GNEWS=0 on Railway.
  if (process.env.GNEWS !== "0" && (await claimJob("gnews", 30 * 60)).claimed) {
    const slot = Math.floor(Date.now() / (30 * 60 * 1000));
    fireAndForgetGet(baseUrl, `pipeline/gnews?slot=${slot}`, secret);
    actions.push("gnews");
  }

  // ─── Opinion: every 12h ───
  if ((await claimJob("opinion", 12 * 60 * 60)).claimed) {
    fireAndForget(baseUrl, "pipeline/opinion", {}, secret);
    actions.push("opinion");
  }

  // ─── Cleanup: daily ───
  if ((await claimJob("cleanup", 24 * 60 * 60)).claimed) {
    fireAndForget(baseUrl, "pipeline/cleanup", {}, secret);
    actions.push("cleanup");
  }

  // ─── Morning newsletter: the route sends at 7 am local time per state ───
  if ((await claimJob("newsletter", 50 * 60)).claimed) {
    fireAndForgetGet(baseUrl, "pipeline/newsletter-send", secret);
    actions.push("newsletter");
  }

  // ─── Guides: one service article a day per paper (3 papers per run) ───
  if ((await claimJob("service_articles", 30 * 60)).claimed) {
    fireAndForgetGet(baseUrl, "pipeline/service-articles", secret);
    actions.push("service_articles");
  }

  // ─── Directory: continue / start OpenStreetMap imports (resumable) ───
  if ((await claimJob("directory_import", 5 * 60)).claimed) {
    fireAndForgetGet(baseUrl, "pipeline/directory-import", secret);
    actions.push("directory_import");
  }

  // ─── Business Spotlight profiles go live 24 hours after payment ───
  if ((await claimJob("spotlight_publish", 30 * 60)).claimed) {
    fireAndForgetGet(baseUrl, "pipeline/spotlight-publish", secret);
    actions.push("spotlight_publish");
  }

  // ─── Push notifications: the route keeps to 2 a day per paper, 8 am-9 pm local ───
  if ((await claimJob("push_auto", 20 * 60)).claimed) {
    fireAndForgetGet(baseUrl, "pipeline/push-auto", secret);
    actions.push("push_auto");
  }

  // ─── CJ partner offers: every 6 hours, only on a service copy that has the token ───
  if (process.env.CJ_TOKEN && (await claimJob("cj_import", 6 * 60 * 60)).claimed) {
    void importCj().then((r) => { if (!r.ok) console.error("[cj]", r.error); }).catch((e) => console.error("[cj]", e));
    actions.push("cj_import");
  }

  // ─── Submit sitemaps to Google & Bing: daily ───
  if ((await claimJob("submit_sitemaps", 24 * 60 * 60)).claimed) {
    fireAndForget(baseUrl, "admin/submit-sitemaps", {}, secret);
    actions.push("submit_sitemaps");
  }

  // ─── Search Console property setup: hourly until every site is done ───
  // Self-healing: a site whose DNS had not propagated yet is retried on the
  // next pass, and once all 50 have a usable domain property this is a no-op.
  //
  // Check the credentials *before* claiming. The app runs as several service
  // copies and any of them can win the claim; one that lacks the variables
  // would take the claim, skip the work, and block the copy that does have
  // them for the next hour.
  if (hasCloudflareCredentials() && hasGscCredentials() && (await claimJob("gsc_setup", 60 * 60)).claimed) {
    fireAndForget(baseUrl, "admin/gsc-setup?step=auto", {}, secret);
    actions.push("gsc_setup");
  }

  // ─── Advertorial campaigns: publish the day's batch ───
  // Checked hourly but each campaign schedules its own next day, so this only
  // does work when one is actually due.
  if ((await claimJob("campaigns", 60 * 60)).claimed) {
    fireAndForget(baseUrl, "admin/campaign", { publish: true }, secret);
    actions.push("campaigns");
  }

  // ─── Database indexes: daily, idempotent (CREATE INDEX IF NOT EXISTS) ───
  // Cheap when there is nothing to do, and means a new index added to the code
  // gets applied without anyone remembering to run it.
  if ((await claimJob("optimize_db", 24 * 60 * 60)).claimed) {
    fireAndForget(baseUrl, "admin/optimize-db", {}, secret);
    actions.push("optimize_db");
  }

  // ─── Table compaction: weekly ───
  // The daily cleanup deletes from feed_items, facebook_posts and page_views
  // but a delete never shrinks the file; feed_items reached 385 MB for 29 MB
  // of rows. VACUUM FULL rewrites them, locking each for a few seconds.
  // Move existing free-licence photos to our R2 bucket, newest first, until
  // none are left (api/admin/images-to-r2). Off with IMAGES_R2=0.
  if (process.env.IMAGES_R2 !== "0" && process.env.R2_BUCKET && (await claimJob("images_r2", 5 * 60)).claimed) {
    fireAndForgetGet(baseUrl, "admin/images-to-r2?limit=400&par=8", secret);
    actions.push("images_r2");
  }

  if ((await claimJob("compact_db", 7 * 24 * 60 * 60)).claimed) {
    fireAndForgetGet(baseUrl, "admin/archive-prune?action=compact", secret);
    actions.push("compact_db");
  }

  if (actions.length === 0) {
    actions.push("nothing_due");
  }

  return NextResponse.json({
    ok: true,
    time: now.toISOString(),
    publishingHours: isPublishingHours(),
    triggered: actions,
  });
}

// Also support GET for simple cron services
export async function GET(req: NextRequest) {
  return POST(req);
}

function getBaseUrl(req: NextRequest): string {
  // Dispatch pipeline stages to ourselves over loopback. Using the public
  // hostname sent every internal call out through Cloudflare and back —
  // billable egress + ingress + a TLS handshake for a same-process call.
  void req;
  return `http://127.0.0.1:${process.env.PORT || 3000}`;
}

/**
 * Fire and forget — send request but don't wait for response.
 * This ensures the cron endpoint returns fast (< 5s).
 */
/**
 * Same as fireAndForget, for a route that only answers GET and takes its key
 * in the query string rather than an Authorization header. cron/facebook-post
 * is one; posting a body at it would get a 405 and the failure would be
 * invisible, since nothing waits for the answer.
 */
function fireAndForgetGet(baseUrl: string, path: string, secret: string): void {
  const sep = path.includes("?") ? "&" : "?";
  fetch(`${baseUrl}/api/${path}${sep}key=${encodeURIComponent(secret)}`, {
    method: "GET",
  }).catch((err) => {
    console.error(`Fire-and-forget failed for ${path}:`, err);
  });
}

function fireAndForget(
  baseUrl: string,
  path: string,
  body: Record<string, unknown>,
  secret: string
): void {
  fetch(`${baseUrl}/api/${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${secret}`,
    },
    body: JSON.stringify(body),
  }).catch((err) => {
    console.error(`Fire-and-forget failed for ${path}:`, err);
  });
}
