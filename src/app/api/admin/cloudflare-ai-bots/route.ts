import { NextRequest, NextResponse } from "next/server";
import { sites } from "@/config/sites";

/**
 * AI search crawlers (PerplexityBot etc.) were blocked by Cloudflare's
 * "Block AI bots" setting. This turns that block off on every zone of the
 * network while Cloudflare's managed robots.txt keeps asking training crawlers
 * (GPTBot, ClaudeBot, Google-Extended...) to stay out.
 *   GET ?key=CRON_SECRET            -> show the current setting per zone
 *   GET ?key=CRON_SECRET&apply=1    -> set ai_bots_protection = "disabled" and stop Cloudflare's
 *                                     managed robots.txt, so our own (src/config/crawlers.ts) decides:
 *                                     training crawlers out, Google-Extended and AI search crawlers in
 */
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: NextRequest) {
  const key = req.nextUrl.searchParams.get("key") || req.headers.get("authorization")?.replace("Bearer ", "");
  if (!process.env.CRON_SECRET || key !== process.env.CRON_SECRET) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!token) return NextResponse.json({ error: "CLOUDFLARE_API_TOKEN missing" }, { status: 500 });
  const apply = req.nextUrl.searchParams.get("apply") === "1";
  const H = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const ours = new Set(Object.values(sites).map((s) => s.domain));
  const zones: { id: string; name: string }[] = [];
  for (let page = 1; page <= 5; page++) {
    const r = await fetch(`https://api.cloudflare.com/client/v4/zones?per_page=50&page=${page}`, { headers: H }).then((x) => x.json()).catch(() => null);
    for (const z of r?.result || []) if (ours.has(z.name)) zones.push({ id: z.id, name: z.name });
    if (!r?.result?.length || r.result.length < 50) break;
  }
  // ?show=domain: the full Cloudflare bot settings of one zone, to see which switch does what
  const show = req.nextUrl.searchParams.get("show");
  if (show) {
    const z = zones.find((x) => x.name === show);
    if (!z) return NextResponse.json({ error: "zone not found" }, { status: 404 });
    const cur = await fetch(`https://api.cloudflare.com/client/v4/zones/${z.id}/bot_management`, { headers: H }).then((x) => x.json()).catch(() => null);
    return NextResponse.json(cur);
  }
  // ?allowperplexity=1[&only=domain]: a first custom rule that lets PerplexityBot / Perplexity-User through
  // (Cloudflare blocks them by default); added once, kept above the country block
  if (req.nextUrl.searchParams.get("allowperplexity") === "1") {
    const only = req.nextUrl.searchParams.get("only");
    const res = [];
    for (const z of zones.filter((x) => !only || x.name === only)) {
      const ep = await fetch(`https://api.cloudflare.com/client/v4/zones/${z.id}/rulesets/phases/http_request_firewall_custom/entrypoint`, { headers: H }).then((x) => x.json()).catch(() => null);
      const rules = (ep?.result?.rules || []) as { id: string; description?: string; expression: string; action: string; action_parameters?: unknown; enabled?: boolean }[];
      if (rules.some((r) => r.description === "Allow Perplexity")) { res.push({ zone: z.name, ok: true, note: "exists" }); continue; }
      const allow = { description: "Allow Perplexity", expression: '(http.user_agent contains "PerplexityBot") or (http.user_agent contains "Perplexity-User")', action: "skip", enabled: true,
        action_parameters: { ruleset: "current", phases: ["http_request_firewall_managed", "http_request_sbfm"], products: ["bic", "hot", "securityLevel", "uaBlock", "zoneLockdown", "waf", "rateLimit"] }, logging: { enabled: true } };
      const keep = rules.map((r) => ({ description: r.description, expression: r.expression, action: r.action, enabled: r.enabled, ...(r.action_parameters ? { action_parameters: r.action_parameters } : {}) }));
      const put = ep?.result?.id
        ? await fetch(`https://api.cloudflare.com/client/v4/zones/${z.id}/rulesets/${ep.result.id}`, { method: "PUT", headers: H, body: JSON.stringify({ rules: [allow, ...keep] }) }).then((x) => x.json()).catch((e) => ({ success: false, errors: [String(e)] }))
        : await fetch(`https://api.cloudflare.com/client/v4/zones/${z.id}/rulesets`, { method: "POST", headers: H, body: JSON.stringify({ name: "default", kind: "zone", phase: "http_request_firewall_custom", rules: [allow] }) }).then((x) => x.json()).catch((e) => ({ success: false, errors: [String(e)] }));
      res.push({ zone: z.name, ok: !!put?.success, error: put?.success ? undefined : JSON.stringify(put?.errors || "").slice(0, 300) });
    }
    return NextResponse.json({ zones: res.length, results: res });
  }
  // ?allowai=1[&only=domain]: every AI crawler welcome: the "AI Crawl Control - Block AI bots by User Agent"
  // custom rule is switched off and AI training is allowed in bot settings (the network wants to be known by every AI)
  if (req.nextUrl.searchParams.get("allowai") === "1") {
    const only = req.nextUrl.searchParams.get("only");
    const res = [];
    for (const z of zones.filter((x) => !only || x.name === only)) {
      const ep = await fetch(`https://api.cloudflare.com/client/v4/zones/${z.id}/rulesets/phases/http_request_firewall_custom/entrypoint`, { headers: H }).then((x) => x.json()).catch(() => null);
      const rules = (ep?.result?.rules || []) as { id: string; description?: string; expression: string; action: string; action_parameters?: unknown; enabled?: boolean }[];
      const target = rules.filter((r) => /AI Crawl Control|Block AI bots/i.test(r.description || "") && r.enabled !== false);
      let ruleOk = true, ruleErr: string | undefined;
      for (const r of target) {
        const patch = await fetch(`https://api.cloudflare.com/client/v4/zones/${z.id}/rulesets/${ep.result.id}/rules/${r.id}`, { method: "PATCH", headers: H, body: JSON.stringify({ description: r.description, expression: r.expression, action: r.action, enabled: false, ...(r.action_parameters ? { action_parameters: r.action_parameters } : {}) }) }).then((x) => x.json()).catch(() => null);
        if (!patch?.success) { ruleOk = false; ruleErr = JSON.stringify(patch?.errors || "").slice(0, 200); }
      }
      // bot settings take the whole object back: read, change ai_training, write
      const cur = await fetch(`https://api.cloudflare.com/client/v4/zones/${z.id}/bot_management`, { headers: H }).then((x) => x.json()).catch(() => null);
      const conf = { ...(cur?.result || {}) } as Record<string, unknown>;
      for (const k of ["using_latest_model", "is_robots_txt_managed", "ai_bots_migration_opt_out", "bot_preference_sync_enabled"]) delete conf[k];
      conf.ai_training = "disabled";
      const bm = await fetch(`https://api.cloudflare.com/client/v4/zones/${z.id}/bot_management`, { method: "PUT", headers: H, body: JSON.stringify(conf) }).then((x) => x.json()).catch(() => null);
      res.push({ zone: z.name, rulesOff: target.length, ruleOk, ruleErr, trainingAllowed: !!bm?.success, bmErr: bm?.success ? undefined : JSON.stringify(bm?.errors || "").slice(0, 200) });
    }
    return NextResponse.json({ zones: res.length, results: res });
  }
  // ?rules=domain: the zone's custom/managed firewall rules that mention a crawler (read-only)
  const rz = req.nextUrl.searchParams.get("rules");
  if (rz) {
    const z = zones.find((x) => x.name === rz);
    if (!z) return NextResponse.json({ error: "zone not found" }, { status: 404 });
    const list = await fetch(`https://api.cloudflare.com/client/v4/zones/${z.id}/rulesets`, { headers: H }).then((x) => x.json()).catch(() => null);
    const out = [];
    for (const rs of list?.result || []) {
      const full = await fetch(`https://api.cloudflare.com/client/v4/zones/${z.id}/rulesets/${rs.id}`, { headers: H }).then((x) => x.json()).catch(() => null);
      out.push({ id: rs.id, name: rs.name, phase: rs.phase, kind: rs.kind, rules: (full?.result?.rules || []).map((r: { id: string; description?: string; action?: string; expression?: string; enabled?: boolean }) => ({ id: r.id, d: r.description, a: r.action, on: r.enabled, x: String(r.expression || "").slice(0, 400) })) });
    }
    return NextResponse.json({ rulesets: out, listErrors: list?.errors });
  }
  // ?aiopen=1[&only=domain]: let AI assistants open pages when a person asks (ChatGPT-User, Perplexity-User,
  // Claude-User) and stop Cloudflare from writing its own AI rules into robots.txt, so ours decides
  // (src/config/crawlers.ts: training crawlers out; search, assistants and Google-Extended in)
  if (req.nextUrl.searchParams.get("aiopen") === "1") {
    const only = req.nextUrl.searchParams.get("only");
    const res = [];
    for (const z of zones.filter((x) => !only || x.name === only)) {
      const put = await fetch(`https://api.cloudflare.com/client/v4/zones/${z.id}/bot_management`, { method: "PUT", headers: H, body: JSON.stringify({ ai_bots_protection: "disabled", ai_user: "disabled", ai_search: "disabled", bot_preference_sync_enabled: false, is_robots_txt_managed: false }) }).then((x) => x.json()).catch((e) => ({ success: false, errors: [String(e)] }));
      res.push({ zone: z.name, ok: !!put?.success, ai_user: put?.result?.ai_user, sync: put?.result?.bot_preference_sync_enabled, error: put?.success ? undefined : JSON.stringify(put?.errors || "").slice(0, 200) });
    }
    return NextResponse.json({ zones: res.length, results: res });
  }
  const out: { zone: string; before?: string; after?: string; error?: string }[] = [];
  for (const z of zones) {
    const cur = await fetch(`https://api.cloudflare.com/client/v4/zones/${z.id}/bot_management`, { headers: H }).then((x) => x.json()).catch(() => null);
    const before = cur?.result?.ai_bots_protection;
    if (!apply) { out.push({ zone: z.name, before, error: cur?.success ? undefined : JSON.stringify(cur?.errors || "").slice(0, 160) }); continue; }
    const put = await fetch(`https://api.cloudflare.com/client/v4/zones/${z.id}/bot_management`, { method: "PUT", headers: H, body: JSON.stringify({ ai_bots_protection: "disabled", is_robots_txt_managed: false }) }).then((x) => x.json()).catch(() => null);
    out.push({ zone: z.name, before, after: `${put?.result?.ai_bots_protection} robots_managed=${put?.result?.is_robots_txt_managed}`, error: put?.success ? undefined : JSON.stringify(put?.errors || "").slice(0, 160) });
  }
  return NextResponse.json({ zones: zones.length, applied: apply, results: out });
}
