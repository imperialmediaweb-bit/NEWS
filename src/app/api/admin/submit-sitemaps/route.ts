import { NextRequest, NextResponse } from "next/server";
import { sites } from "@/config/sites";
import pool from "@/lib/db";
import { getGoogleAccessToken } from "@/lib/google-auth";
import { submitToIndexNow } from "@/lib/indexnow";
import { publishedTopics } from "@/lib/city-guides";
import { GOOGLE_FOCUS, GOOGLE_TIDY, refreshFocus } from "@/lib/google-focus";

/**
 * Submit all 50 site sitemaps to search engines.
 *
 * Methods:
 * 1. IndexNow — Bing, Yandex, Seznam, Naver (instant indexing)
 * 2. WebSub/PubSubHubbub — notify hub of feed updates
 * 3. Google Search Console API — submit sitemap.xml + news-sitemap.xml
 *
 * POST — start submission (fire-and-forget)
 * GET  — check results
 */


async function getGSCToken(): Promise<string | null> {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const key = process.env.GOOGLE_SERVICE_ACCOUNT_KEY;
  if (!email || !key) return null;

  try {
    return await getGoogleAccessToken(
      email,
      key,
      "https://www.googleapis.com/auth/webmasters"
    );
  } catch (err) {
    console.error("[sitemap-submit] Failed to get GSC token:", err);
    return null;
  }
}

async function submitToGSC(
  token: string,
  domain: string,
  sitemapUrl: string
): Promise<string> {
  try {
    // the account owns domain properties (sc-domain:); fall back to the URL-prefix one
    const feedpath = encodeURIComponent(sitemapUrl);
    let last = "";
    for (const prop of [`sc-domain:${domain}`, `https://${domain}/`]) {
      const url = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(prop)}/sitemaps/${feedpath}`;
      const res = await fetch(url, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });
      if (res.ok || res.status === 204) return "OK";
      last = `FAILED (${res.status}): ${(await res.text()).slice(0, 120)}`;
    }
    return last;
  } catch (err) {
    return `ERROR: ${String(err).slice(0, 80)}`;
  }
}

const BING_API = "https://ssl.bing.com/webmaster/api.svc/json";

/** Sites registered in Bing Webmaster Tools, keyed by bare host (Bing may hold the www form). */
async function getBingSites(): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const key = process.env.BING_WEBMASTER_KEY;
  if (!key) return map;
  try {
    const res = await fetch(`${BING_API}/GetUserSites?apikey=${key}`);
    const data = (await res.json()) as { d?: { Url: string; IsVerified: boolean }[] };
    for (const x of data.d || []) {
      if (x.IsVerified) map.set(x.Url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""), x.Url);
    }
  } catch {
    // Bing unreachable: the per-site step reports it
  }
  return map;
}

let bingThrottled = false;

/** Submit sitemap.xml and news-sitemap.xml to Bing Webmaster Tools for one site. */
async function submitToBing(domain: string, bingSites: Map<string, string>): Promise<string> {
  const key = process.env.BING_WEBMASTER_KEY;
  if (!key) return "SKIPPED";
  const siteUrl = bingSites.get(domain);
  if (!siteUrl) return "NOT IN BING";
  if (bingThrottled) return "THROTTLED (next run)";
  try {
    for (const feed of ["sitemap.xml", "news-sitemap.xml", "directory-sitemap.xml"]) {
      const res = await fetch(`${BING_API}/SubmitFeed?apikey=${key}`, {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({ siteUrl, feedUrl: `${siteUrl.replace(/\/$/, "")}/${feed}` }),
      });
      if (!res.ok) {
        const body = (await res.text()).slice(0, 100);
        // Bing caps submissions per account per day: stop asking for the rest of this run
        if (/Throttle/i.test(body)) bingThrottled = true;
        return `FAILED (${res.status}): ${body}`;
      }
    }
    return "OK";
  } catch (err) {
    return `ERROR: ${String(err).slice(0, 80)}`;
  }
}

async function submitSitemaps() {
  const results: {
    domain: string;
    indexnow: string;
    websub: string;
    gsc_sitemap: string;
    gsc_news: string;
    bing: string;
  }[] = [];

  // Get Google Search Console token once for all sites
  const gscToken = await getGSCToken();
  if (!gscToken) {
    console.log("[sitemap-submit] No GSC credentials configured, skipping GSC submission");
  } else {
    console.log("[sitemap-submit] GSC token obtained, will submit sitemaps to Search Console");
  }

  const bingSites = await getBingSites();
  bingThrottled = false;

  // start at a different state each day, so Bing's daily cap does not always land on the same ones
  const all = Object.values(sites);
  const shift = Math.floor(Date.now() / 86400000) % all.length;
  for (const site of all.slice(shift).concat(all.slice(0, shift))) {
    const domain = site.domain;
    let indexnowStatus = "OK";
    let websubStatus = "OK";
    let gscSitemapStatus = "SKIPPED";
    let gscNewsStatus = "SKIPPED";

    // 1. IndexNow — submit sitemap URL to Bing/Yandex (per-domain key, then legacy)
    try {
      const ok = await submitToIndexNow(domain, [`https://${domain}/sitemap.xml`, `https://${domain}/news-sitemap.xml`, `https://${domain}/directory-sitemap.xml`, `https://${domain}/directory`,
        // guide pages whose text changes with the date
        ...publishedTopics(site.slug).filter((t) => t.slug === "today" || t.slug === "this-weekend").map((t) => `https://${domain}${t.href}`)]);
      if (!ok) indexnowStatus = "FAILED";
    } catch (err) {
      indexnowStatus = `ERROR: ${String(err).slice(0, 80)}`;
    }

    // 2. WebSub — notify Google's hub about feed updates
    try {
      const feedUrl = `https://${domain}/feed`;
      const hubRes = await fetch("https://pubsubhubbub.appspot.com/", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: `hub.mode=publish&hub.url=${encodeURIComponent(feedUrl)}`,
      });
      if (!hubRes.ok) {
        websubStatus = `FAILED (${hubRes.status})`;
      }
    } catch (err) {
      websubStatus = `ERROR: ${String(err).slice(0, 80)}`;
    }

    // 3. Google Search Console API — submit sitemap.xml + news-sitemap.xml
    if (gscToken) {
      gscSitemapStatus = await submitToGSC(
        gscToken,
        domain,
        `https://${domain}/sitemap.xml`
      );
      gscNewsStatus = await submitToGSC(
        gscToken,
        domain,
        `https://${domain}/news-sitemap.xml`
      );
      // the business directory (towns, fields, best-of lists, owner-run listings)
      await submitToGSC(gscToken, domain, `https://${domain}/directory-sitemap.xml`).catch(() => null);
      // the Google test: choose the best local stories again and send the short list (lib/google-focus.ts)
      const focus = Object.values(sites).find((s) => s.domain === domain && GOOGLE_FOCUS.has(s.slug));
      // papers with only the old stories hidden: protect what brought readers since yesterday
      const tidy = Object.values(sites).find((s) => s.domain === domain && GOOGLE_TIDY.has(s.slug));
      if (tidy) await refreshFocus(tidy.slug).catch((e) => console.error("[google-tidy]", tidy.slug, e));
      if (focus) {
        await refreshFocus(focus.slug).catch((e) => console.error("[google-focus]", focus.slug, e));
        const st = await submitToGSC(gscToken, domain, `https://${domain}/google-sitemap.xml`);
        if (st !== "OK") console.error("[google-focus]", focus.slug, st);
      }
    }

    results.push({
      domain,
      indexnow: indexnowStatus,
      websub: websubStatus,
      gsc_sitemap: gscSitemapStatus,
      gsc_news: gscNewsStatus,
      bing: await submitToBing(domain, bingSites),
    });

    // Small delay to avoid rate limits
    await new Promise((r) => setTimeout(r, 150));
  }

  const indexnowOk = results.filter((r) => r.indexnow === "OK").length;
  const websubOk = results.filter((r) => r.websub === "OK").length;
  const gscSitemapOk = results.filter((r) => r.gsc_sitemap === "OK").length;
  const gscNewsOk = results.filter((r) => r.gsc_news === "OK").length;
  const bingOk = results.filter((r) => r.bing === "OK").length;

  const summary = {
    total: results.length,
    indexnowOk,
    websubOk,
    gscSitemapOk,
    gscNewsOk,
    bingOk,
    gscConfigured: !!gscToken,
    results,
    completedAt: new Date().toISOString(),
  };

  await pool.query(
    `INSERT INTO pipeline_config (key, value) VALUES ('sitemap_submit_results', $1)
     ON CONFLICT (key) DO UPDATE SET value = $1`,
    [JSON.stringify(summary)]
  );

  console.log(
    `[sitemap-submit] Done: IndexNow ${indexnowOk}/50, WebSub ${websubOk}/50, GSC Sitemap ${gscSitemapOk}/50, GSC News ${gscNewsOk}/50`
  );
}

export async function POST(req: NextRequest) {
  const token =
    req.headers.get("authorization")?.replace("Bearer ", "") ||
    req.nextUrl.searchParams.get("key") ||
    req.cookies.get("admin_token")?.value;
  if (token !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  submitSitemaps().catch((err) => console.error("[sitemap-submit] Error:", err));

  return NextResponse.json({
    message:
      "Submitting to IndexNow + WebSub + Google Search Console. Check GET for results in 2-3 minutes.",
  });
}

export async function GET(req: NextRequest) {
  const token =
    req.headers.get("authorization")?.replace("Bearer ", "") ||
    req.nextUrl.searchParams.get("key") ||
    req.cookies.get("admin_token")?.value;
  if (token !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { rows } = await pool.query(
      "SELECT value FROM pipeline_config WHERE key = 'sitemap_submit_results'"
    );
    if (rows.length === 0) {
      return NextResponse.json({ message: "No results yet. Run POST first." });
    }
    return NextResponse.json(JSON.parse(rows[0].value));
  } catch {
    return NextResponse.json({ message: "No results yet." });
  }
}
