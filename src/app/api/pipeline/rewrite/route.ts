import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { isPublishingHours } from "@/config/feeds";
import { sectionFor, rewriteFromSource } from "@/lib/pipeline/rewriter";
import { factCheck, repairNames, inventedDurations } from "@/lib/pipeline/fact-check";
import { fetchSourceText } from "@/lib/pipeline/source-fetch";
import { findImage } from "@/lib/pipeline/images";
import { storeImage } from "@/lib/pipeline/image-store";
import { publishArticle } from "@/lib/pipeline/publisher";
import { findSecondSource } from "@/lib/pipeline/second-source";
import { logRunStart, logRunEnd, isPipelineEnabled } from "@/lib/pipeline/scheduler";
import { sites } from "@/config/sites";
import { usedPhotos } from "@/lib/pipeline/used-photos";
import { notForPaper } from "@/lib/pipeline/relevance";
import { MIN_STORY_WORDS, isEmptyStory, isOpinionSource, otherStateStory, skipsWeakStories, storyWords } from "@/lib/pipeline/weak-story";
import { sourceLine } from "@/lib/seo-text";
import { refreshSituations } from "@/lib/pipeline/situation-refresh";

/**
 * Minimum characters of real source material before an article is worth
 * writing. Below this the model would be filling in rather than reporting.
 * The Romanian network landed on 500 after starting at 800.
 */
const MIN_SOURCE_CHARS = 500;

/** Past this it is a page, not an article. See where it is applied below. */
const MAX_SOURCE_CHARS = 20000;

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function authCheck(req: NextRequest): boolean {
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  return token === process.env.CRON_SECRET;
}

export async function POST(req: NextRequest) {
  if (!authCheck(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!(await isPipelineEnabled())) {
    return NextResponse.json({ message: "Pipeline disabled" });
  }

  const body = await req.json().catch(() => ({}));
  const batchSize = body.batchSize || 10;

  // Which states would this batch serve, without claiming or publishing
  // anything. The selection is the part of this route that has gone wrong
  // twice — once taking the stalest items, once taking the same ten states
  // every run — and both times it was invisible, because nothing failed. This
  // answers "who is next" directly, and it answers it outside publishing
  // hours, which is when you are usually asking.
  if (body.dryRun) {
    const { rows } = await pool.query(
      `WITH silence AS (
         SELECT s.state, max(a.published_at) AS last_published
           FROM sites s
           LEFT JOIN articles a ON a.site_id = s.id
          GROUP BY s.state
       )
       SELECT ranked.state, ranked.rn, silence.last_published
         FROM (
           SELECT id, state,
                  row_number() OVER (PARTITION BY state ORDER BY created_at DESC) AS rn
             FROM feed_items
            WHERE status = 'pending'
              AND created_at > NOW() - INTERVAL '24 hours'
         ) ranked
         LEFT JOIN silence ON silence.state = ranked.state
        ORDER BY ranked.rn ASC, silence.last_published ASC NULLS FIRST
        LIMIT $1`,
      [batchSize]
    );
    return NextResponse.json({
      dryRun: true,
      batchSize,
      wouldServe: rows.map((r) => ({
        state: r.state,
        lastPublished: r.last_published,
      })),
    });
  }

  if (!isPublishingHours()) {
    return NextResponse.json({ message: "Outside publishing hours (6 AM - 10 PM ET)" });
  }

  const startTime = Date.now();
  const runId = await logRunStart("rewrite");

  // Take the freshest pending item from as many different states as possible.
  //
  // This used to be a plain `ORDER BY created_at ASC LIMIT 10` over the whole
  // queue, which had two problems. It published the stalest news first, on a
  // news site. And because the queue is one shared FIFO for all fifty states,
  // whichever states happened to be near the front consumed the entire budget:
  // Florida was sitting on 36,045 pending items, Georgia 23,733 and Delaware
  // 15,552, none of them failing, just never reached — those three had not
  // published an article in two days while the rest of the network was fine.
  //
  // row_number() per state and ordering by it takes one item from each state
  // before taking a second from any, so a large backlog can no longer starve
  // anyone. Restricting to the last day both bounds the scan and stops us
  // publishing two-week-old items as news.
  //
  // `ORDER BY rn ASC` alone was still not enough, and this is the subtle part.
  // Around forty states have a pending item at any moment, so forty rows tie at
  // rn = 1 and a batch of ten takes whichever ten Postgres happens to produce
  // first. That is not random: the same plan returns the same rows in the same
  // order every run, so the same ten states were served every time and the rest
  // were never reached at all. Sixteen sites went quiet for two days with
  // healthy queues — Texas sitting on 261 pending items, Tennessee 196 — and
  // nothing in the logs to show it, because nothing had failed.
  //
  // Breaking the tie by how long each state has gone without publishing turns
  // the batch into a queue the quietest state is always at the front of. A
  // state that has never published sorts first of all.
  // Goal: at least 12 stories a day on every site. A state's count over the
  // last 24 hours comes first (the furthest behind is served first), then how
  // long it has been silent.
  const { rows: pending } = await pool.query(
    `WITH silence AS (
       SELECT s.state, max(a.published_at) AS last_published,
              count(a.id) FILTER (WHERE a.published_at > now() - interval '24 hours' AND a.category NOT IN ('guides', 'sponsored', 'obituaries')) AS day_count
         FROM sites s
         LEFT JOIN articles a ON a.site_id = s.id
        GROUP BY s.state
     )
     UPDATE feed_items SET status = 'processing'
     WHERE id IN (
       SELECT ranked.id FROM (
         SELECT id, state,
                -- what the state is searching Google for right now is written first
                row_number() OVER (PARTITION BY state ORDER BY (source_feed = 'gnews:trend') DESC, created_at DESC) AS rn
           FROM feed_items
          WHERE status = 'pending'
            AND created_at > NOW() - INTERVAL '24 hours'
       ) ranked
       LEFT JOIN silence ON silence.state = ranked.state
       -- at most NEWS_PER_DAY_MAX news stories a day per paper (default 20): quality over volume
       WHERE coalesce(silence.day_count, 0) < $2
       ORDER BY ranked.rn ASC, LEAST(coalesce(silence.day_count, 0), 12) ASC, silence.last_published ASC NULLS FIRST
       LIMIT $1
     )
     RETURNING *`,
    [batchSize, Number(process.env.NEWS_PER_DAY_MAX || 20)]
  );

  if (pending.length === 0) {
    await logRunEnd(runId, 0, 0, Date.now() - startTime);
    return NextResponse.json({ message: "No pending items", processed: 0 });
  }

  let processed = 0;
  let failed = 0;
  const results: { feedItemId: number; title: string; state: string }[] = [];
  // Rejections come back in the response, not only into a column nobody reads.
  const rejections: { state: string; reason: string }[] = [];

  for (const item of pending) {
    try {
      // Every feed_item has a state — find the matching site for context
      const siteEntry = Object.values(sites).find(
        (s) => s.state === item.state
      );

      if (!siteEntry) {
        throw new Error(`No site config for state: ${item.state}`);
      }

      // Fetch the source article before rewriting.
      //
      // This pipeline used to hand the model a headline and the one or two
      // sentences of RSS description, then ask for a full article — so
      // everything beyond those two sentences had to be invented, which is
      // exactly how a high-school athlete ended up with fabricated quotes from
      // his coaches and from a state athletic association. The Romanian
      // network solved this first and its own comment says why: read the
      // source, and skip anything too thin, "fără halucinare".
      //
      // The gate therefore belongs on the INPUT. A story with no real material
      // behind it should not be published at all, rather than published as
      // invention and then judged on its length afterwards.
      // The feed usually carries the article itself now, so try that before
      // asking the publisher's site for it. Fetching is the unreliable half:
      // WKRG answers a bot with a 403 and a captcha, and every request is a
      // second spent and a chance to be blocked. If the feed already gave us
      // enough, there is nothing to go and get.
      const feedText = (item.description || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

      let material = feedText;
      let publisher = "";
      let sourceLink = item.source_url;

      if (feedText.length < MIN_SOURCE_CHARS) {
        const source = await fetchSourceText(item.source_url);
        if (source.ok) {
          material = source.text!;
          publisher = source.publisher || "";
          sourceLink = source.finalUrl || item.source_url;
        }
      }

      // Bound what goes to the model. A long investigative piece runs around
      // 12,000 characters, so anything past this is a feed carrying the whole
      // rendered page — navigation, sidebars, inline ad scripts — and paying
      // per token to send a model a site's furniture buys nothing. Discovery
      // keeps page-shaped feeds out of the config; this is the backstop for
      // the ones already in it.
      if (material.length > MAX_SOURCE_CHARS) {
        material = material.slice(0, MAX_SOURCE_CHARS);
      }

      if (material.length < MIN_SOURCE_CHARS) {
        failed++;
        const reason = `Source too thin: ${material.length} chars (need ${MIN_SOURCE_CHARS}) — not enough to write from without inventing`;
        rejections.push({ state: item.state, reason });
        await pool.query(
          "UPDATE feed_items SET status = 'failed', error_message = $2 WHERE id = $1",
          [item.id, reason]
        );
        continue;
      }

      // Another outlet's opinion piece is not news (not on the papers of the Google test).
      const strict = skipsWeakStories(siteEntry.slug);
      const refuse = async (reason: string) => {
        failed++;
        rejections.push({ state: item.state, reason });
        await pool.query("UPDATE feed_items SET status = 'failed', error_message = $2 WHERE id = $1", [item.id, reason]);
      };
      // the capital's news on the paper of Washington state, betting bonuses: on all papers, also what was queued before the rule
      const wrongPaper = notForPaper(item.title || "", material, siteEntry.state);
      if (wrongPaper) {
        await refuse(wrongPaper);
        continue;
      }
      if (strict && (isOpinionSource(sourceLink, item.title || "") || isOpinionSource(item.source_url, ""))) {
        await refuse("Opinion piece from another outlet, not news");
        continue;
      }

      // A second outlet's report of the same story, combined and credited: an article
      // built from two sources, not one rewritten piece. Without one it is a single-source
      // brief, still published for readers but kept out of Google (see source_count).
      const second = await findSecondSource(item.title || "", sourceLink, publisher || hostOf(sourceLink)).catch(() => null);
      if (second) material = `SOURCE 1 (${publisher || hostOf(sourceLink)}):\n${material.slice(0, 11000)}\n\nSOURCE 2 (${second.publisher}):\n${second.text}`;

      // With the real article in hand, write from it — real quotes from named
      // people, real institutions, credited to the outlet that reported them.
      const write = (mistakes: string[] = []) => rewriteFromSource(
        siteEntry.name,
        siteEntry.state,
        siteEntry.city,
        material,
        publisher || hostOf(sourceLink),
        sourceLink,
        item.category,
        second ? { publisher: second.publisher, url: second.url } : null,
        strict,
        mistakes
      );
      // names and numbers must match the source exactly: misspelled names are put back to the
      // source's spelling, invented durations count as errors; one more try, then drop the story
      const allowed = [siteEntry.name, siteEntry.state, siteEntry.city, publisher || "", hostOf(sourceLink), String(new Date().getFullYear()), ...(second ? [second.publisher, hostOf(second.url)] : [])];
      const check = (r: Awaited<ReturnType<typeof write>>) => {
        const { rewrite: repaired } = repairNames(r, material);
        return { r: repaired, problems: [...factCheck(repaired, material, allowed), ...inventedDurations(repaired, material).map((d) => `duration "${d}"`)] };
      };
      let { r: rewrite, problems: mismatch } = check(await write());
      if (mismatch.length) ({ r: rewrite, problems: mismatch } = check(await write(mismatch)));
      if (mismatch.length) {
        failed++;
        const reason = `Fact check: not in the source: ${mismatch.join("; ")}`.slice(0, 500);
        rejections.push({ state: item.state, reason });
        await pool.query("UPDATE feed_items SET status = 'failed', error_message = $2 WHERE id = $1", [item.id, reason]);
        continue;
      }

      // A story with no connection to the state does not belong on its site;
      // the feeds are local outlets, but they carry wire and world stories too.
      if (rewrite.aboutState === false) {
        failed++;
        const reason = `Not about ${siteEntry.state}: "${rewrite.title.slice(0, 120)}"`;
        rejections.push({ state: item.state, reason });
        await pool.query("UPDATE feed_items SET status = 'failed', error_message = $2 WHERE id = $1", [item.id, reason]);
        continue;
      }

      if (strict && rewrite.isOpinion === true) {
        await refuse("Opinion piece from another outlet, not news");
        continue;
      }
      if (strict && isEmptyStory(rewrite.title, rewrite.content)) {
        await refuse(`Empty story: "${rewrite.title.slice(0, 120)}"`);
        continue;
      }
      const elsewhere = strict && rewrite.section !== "sports" ? otherStateStory(rewrite.title, rewrite.content, siteEntry.state) : null;
      if (elsewhere) {
        await refuse(`About ${elsewhere}, not ${siteEntry.state}: "${rewrite.title.slice(0, 120)}"`);
        continue;
      }
      const words = storyWords(rewrite.content);
      if (strict && words < MIN_STORY_WORDS) {
        await refuse(`Story too short: ${words} words (need ${MIN_STORY_WORDS})`);
        continue;
      }

      // Every feed is configured as local-news; the story's own subject
      // decides where it is filed.
      const category = sectionFor(rewrite, item.category);

      // Find an image (with category fallback for precision)
      // an official release's own photo comes first, credited to the agency
      const releasePhoto = String(item.description || "").match(/<!--img:(https:[^>\s]+)-->/)?.[1];
      const image = releasePhoto
        ? { url: releasePhoto, alt: rewrite.title, credit: `Photo: ${item.source_feed || "official release"}` }
        : await findImage(rewrite.suggestedImageQuery, category, { title: rewrite.title, state: item.state, avoid: await usedPhotos(siteEntry.slug) });
      // our own WebP copy on R2 for free-licence photos; the original if that fails
      const stored = image?.url ? await storeImage(image.url, rewrite.title, !!releasePhoto).catch(() => null) : null;

      // Publish to the single matching state site
      const published = await publishArticle({
        feedItemId: item.id,
        // the reader (and Google) can open the reports it was written from
        rewrite: { ...rewrite, content: rewrite.content + sourceLine([
          { name: publisher || hostOf(sourceLink), url: sourceLink },
          ...(second ? [{ name: second.publisher, url: second.url }] : []),
        ]) },
        category,
        sourceUrl: item.source_url,
        imageUrl: stored || image?.url || null,
        imageCredit: image?.credit || null,
        state: item.state,
        sources: second ? 2 : 1,
      });

      // publishArticle returns 0 when it rejects the article or hits a
      // duplicate slug, and only marks the feed item when it actually
      // publishes. Ignoring that return left every rejected item sitting at
      // 'processing' for ever — 46 per state had piled up — while the run
      // counted it as processed and reported success.
      if (published.published === 0) {
        failed++;
        const reason = published.reason || "Not published (no reason given)";
        rejections.push({ state: item.state, reason });
        await pool.query(
          "UPDATE feed_items SET status = 'failed', error_message = $2 WHERE id = $1",
          [item.id, reason.slice(0, 500)]
        );
        continue;
      }

      processed++;
      results.push({
        feedItemId: item.id,
        title: rewrite.title,
        state: item.state,
      });
    } catch (error) {
      failed++;
      await pool.query(
        "UPDATE feed_items SET status = 'failed', error_message = $2 WHERE id = $1",
        [item.id, String(error).slice(0, 500)]
      );
      console.error(`Rewrite failed for feed_item ${item.id}:`, error);
    }
  }

  const renewed = await refreshSituations().catch((e) => { console.error("[situation]", e); return 0; });

  await logRunEnd(runId, processed, failed, Date.now() - startTime);

  return NextResponse.json({
    processed,
    failed,
    renewed,
    results,
    ...(rejections.length > 0 && { rejections }),
    durationMs: Date.now() - startTime,
  });
}
