import { NextRequest, NextResponse } from "next/server";
import { DECLARED_BLOCKED_CRAWLERS } from "@/config/crawlers";

/**
 * Security middleware — protects against bots, hackers, and abuse.
 *
 * Features:
 * 1. Rate limiting per IP (in-memory, resets on deploy)
 * 2. Bot/scanner blocking (known bad user agents)
 * 3. Security headers (XSS, clickjacking, MIME sniffing)
 * 4. Block common attack paths (wp-admin, .env, etc.)
 * 5. Admin route protection
 */

// ─── Rate limiting (in-memory) ───
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW = 60_000; // 1 minute
const RATE_LIMIT_MAX_REQUESTS = 120; // 120 req/min per IP
const RATE_LIMIT_API_MAX = 30; // 30 req/min for API routes

// ─── Known bad bots / scanners ───
const BAD_BOT_PATTERNS = [
  /sqlmap/i,
  /nikto/i,
  /nmap/i,
  /masscan/i,
  /dirbuster/i,
  /gobuster/i,
  /wpscan/i,
  /acunetix/i,
  /nessus/i,
  /openvas/i,
  /burpsuite/i,
  /metasploit/i,
  /hydra/i,
  /havij/i,
  /zmeu/i,
  /morfeus/i,
  /papastats/i,
  /python-requests\/[0-9]/i,
  /scrapy/i,
  /wget/i,
  /curl\/[0-9]/i,
  // The named crawlers live in src/config/crawlers.ts, because robots.txt has
  // to declare the same list. It used to say "Allow: /" to every one of them
  // while this answered 403, which reads as a broken site rather than a
  // closed door.
  ...DECLARED_BLOCKED_CRAWLERS.map(
    (agent) => new RegExp(agent.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i")
  ),
];

// ─── Motoare AI mici: permise, dar cu frână (22.12.2026) ───
// Exa făcea ~30.000 de pagini/oră. Max FRANA_AI_PE_ORA pe server, apoi 429.
// 28.12.2026: Exa și Epochal luau o treime din trafic (3,2 GB din 9,5 GB în 3 ore) → frână strânsă, nu blocare.
// 29.12.2026: Epochal blocat de tot (src/config/crawlers.ts); Exa rămâne cu frâna.
const FRANA_AI_PE_ORA = Number(process.env.FRANA_AI_PE_ORA || 700);
const FRANA_STRANSA_PE_ORA = Number(process.env.FRANA_STRANSA_PE_ORA || 150);
const ROBOTI_CU_FRANA: [string, RegExp, number][] = [
  ["exa", /ExaSearchBot/i, FRANA_STRANSA_PE_ORA],
  ["keenable", /KeenableBot/i, FRANA_AI_PE_ORA],
];
const franaAi = new Map<string, { count: number; resetAt: number }>();

function robotFranat(ua: string): boolean {
  for (const [nume, re, max] of ROBOTI_CU_FRANA) {
    if (!re.test(ua)) continue;
    const now = Date.now();
    const e = franaAi.get(nume);
    if (!e || now > e.resetAt) {
      franaAi.set(nume, { count: 1, resetAt: now + 3_600_000 });
      return false;
    }
    e.count++;
    return e.count > max;
  }
  return false;
}

// ─── Blocked countries (bot traffic sources) ───
const BLOCKED_COUNTRIES = new Set([
  "SG", "VN", "HK", "MY", "ID", "BR", "IN", "PH",
  "TH", "PK", "BD", "NG", "CN",
]);

// ─── Blocked attack paths ───
const BLOCKED_PATHS = [
  "/wp-admin",
  "/wp-login",
  "/wp-content/uploads",
  "/wp-includes",
  "/xmlrpc.php",
  "/.env",
  "/.git",
  "/.htaccess",
  "/config.php",
  "/admin.php",
  "/phpinfo",
  "/phpmyadmin",
  "/pma",
  "/mysql",
  "/wp-config",
  "/backup",
  "/shell",
  "/cmd",
  "/eval",
  "/exec",
  "/.aws",
  "/.docker",
  "/actuator",
  "/api/v1/pods",
  "/debug",
  "/trace",
  "/server-status",
  "/server-info",
  "/.well-known/security.txt",
];

function getClientIp(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}

function isRateLimited(ip: string, isApi: boolean): boolean {
  const now = Date.now();
  const key = isApi ? `api:${ip}` : ip;
  const limit = isApi ? RATE_LIMIT_API_MAX : RATE_LIMIT_MAX_REQUESTS;

  const entry = rateLimitMap.get(key);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW });
    return false;
  }

  entry.count++;
  if (entry.count > limit) {
    return true;
  }
  return false;
}

// Clean up stale rate limit entries every 5 minutes
if (typeof globalThis !== "undefined") {
  const g = globalThis as unknown as { _rlCleanup?: boolean };
  if (!g._rlCleanup) {
    g._rlCleanup = true;
    setInterval(() => {
      const now = Date.now();
      const keys = Array.from(rateLimitMap.keys());
      for (const key of keys) {
        const entry = rateLimitMap.get(key);
        if (entry && now > entry.resetAt) {
          rateLimitMap.delete(key);
        }
      }
    }, 300_000);
  }
}

// Google's own crawlers (search + AdSense review/serving). They must NEVER
// be geo-blocked or rate-limited — a 403/429 to Mediapartners-Google breaks
// ad serving and AdSense approval.
const GOOGLE_CRAWLER = /Googlebot|Mediapartners-Google|AdsBot-Google|Google-Adstxt|Google-Safety|Google-InspectionTool|Storebot-Google|APIs-Google|bingbot/i;

/**
 * First path segments that are listings, not articles — their contents change
 * as new articles publish, so they keep the short edge TTL.
 */
const LISTING_PREFIXES = new Set([
  "tag",
  "hub",
  "feed",
  "seo",
  "author",
  "search",
  "category",
]);

/**
 * True for a page whose content is fixed once published: an article, a web
 * story, an imported WordPress article. These are `/<section>/<slug>` and the
 * slug is always long, which is what separates them from a listing page.
 *
 * An article edited in the admin can take a day to change at the edge. That is
 * the trade for not re-rendering the same 2024 article for every crawler.
 */
function isImmutablePage(pathname: string): boolean {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length !== 2) return false;
  if (LISTING_PREFIXES.has(parts[0])) return false;
  return parts[1].length >= 12;
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const ua = req.headers.get("user-agent") || "";
  const ip = getClientIp(req);
  const host = req.headers.get("host") || "";
  const isGoogleCrawler = GOOGLE_CRAWLER.test(ua);

  // ─── 0. Redirect www → non-www (SEO canonical) ───
  if (host.startsWith("www.")) {
    const nonWww = host.replace(/^www\./, "");
    const url = new URL(pathname, `https://${nonWww}`);
    url.search = req.nextUrl.search;
    return NextResponse.redirect(url, 301);
  }

  // ─── 0b. Redirect old WordPress URLs (/YYYY/MM/DD/slug) to /wp-article/slug ───
  const wpMatch = pathname.match(/^\/\d{4}\/\d{2}\/\d{2}\/(.+?)\/?$/);
  if (wpMatch) {
    const slug = wpMatch[1];
    const url = new URL(`/wp-article/${slug}`, req.url);
    return NextResponse.redirect(url, 301);
  }

  // ─── 0b2. Old WordPress addresses of a page (/x/feed, /x/amp) and the bare obituary pages ───
  // They answered 404 to Google and Bing; the page they belonged to is still here.
  // (not /section/story/amp: that is the live AMP page every story links to, and it sends unknown stories to their page itself)
  const oldSuffix = /^\/[^/]+\/[^/]+\/amp$/.test(pathname) ? null : pathname.match(/^\/(?!feed\/|web-stories\/|api\/|admin)(.+?)\/(?:feed|amp|tagdivofficial)\/?$/);
  const moved = pathname === "/comments/feed" || pathname === "/comments/feed/" ? "/feed"
    : oldSuffix ? `/${oldSuffix[1]}`
    : /^\/category\/[a-z-]+\/?$/.test(pathname) ? pathname.replace(/^\/category/, "").replace(/\/$/, "") // WordPress sections
    : pathname === "/directory/listing/sms:" ? "/directory" // how some robots read a "share by text" link
    : /^\/(place-an-obituary|obituaries)\/?$/.test(pathname) ? "/obituaries/submit" : null;
  if (moved) return NextResponse.redirect(new URL(moved, `https://${host || req.nextUrl.host}`), 301);

  // ─── 0c. Block traffic from bot countries (via Cloudflare cf-ipcountry) ───
  // Google/Bing crawlers are exempt — their review teams and crawl nodes
  // operate globally, including from otherwise-blocked regions.
  const country = req.headers.get("cf-ipcountry") || "";
  if (!isGoogleCrawler && country && BLOCKED_COUNTRIES.has(country)) {
    return new NextResponse("Access Denied", { status: 403 });
  }

  // ─── 1. Block known bad bots/scanners ───
  for (const pattern of BAD_BOT_PATTERNS) {
    if (pattern.test(ua)) {
      return new NextResponse("Forbidden", { status: 403 });
    }
  }

  // ─── 1b. Motoarele AI mici, cu frână ───
  if (robotFranat(ua)) {
    return new NextResponse("Too Many Requests", {
      status: 429,
      headers: { "Retry-After": "3600" },
    });
  }

  // ─── 2. Block attack paths ───
  const lowerPath = pathname.toLowerCase();
  for (const blocked of BLOCKED_PATHS) {
    if (lowerPath.startsWith(blocked)) {
      return new NextResponse("Not Found", { status: 404 });
    }
  }

  // Block common file extensions used in attacks
  if (/\.(php|asp|aspx|jsp|cgi|sql|bak|swp|old|orig|save)$/i.test(pathname)) {
    return new NextResponse("Not Found", { status: 404 });
  }

  // ─── 3. Rate limiting ─── (Google/Bing crawlers exempt — 429s to
  // Mediapartners-Google degrade AdSense serving)
  const isApi = pathname.startsWith("/api/");
  if (!isGoogleCrawler && isRateLimited(ip, isApi)) {
    return new NextResponse("Too Many Requests", {
      status: 429,
      headers: {
        "Retry-After": "60",
      },
    });
  }

  // ─── 4. Admin protection — server-side auth ───
  // Skip login page, login API, and Facebook OAuth callback
  if (pathname.startsWith("/admin") && !pathname.startsWith("/admin-login") && !pathname.startsWith("/api/admin/login") && !pathname.startsWith("/api/auth/facebook/callback")) {
    const adminSecret = process.env.CRON_SECRET;
    if (adminSecret) {
      // Check cookie or query param for admin auth
      const adminCookie = req.cookies.get("admin_token")?.value;
      const queryKey = req.nextUrl.searchParams.get("key");

      if (adminCookie !== adminSecret && queryKey !== adminSecret) {
        // Not authenticated — show login page
        // If key is provided but wrong, reject
        if (queryKey && queryKey !== adminSecret) {
          return new NextResponse("Forbidden — invalid key", { status: 403 });
        }

        // Redirect to admin login
        const loginUrl = new URL("/admin-login", req.url);
        loginUrl.searchParams.set("redirect", pathname);
        return NextResponse.redirect(loginUrl);
      }

      // If authenticated via query param, set cookie and redirect clean URL
      if (queryKey === adminSecret && adminCookie !== adminSecret) {
        const redirectUrl = new URL(pathname, req.url);
        const response = NextResponse.redirect(redirectUrl);
        response.cookies.set("admin_token", adminSecret, {
          httpOnly: true,
          secure: true,
          sameSite: "strict",
          maxAge: 60 * 60 * 24 * 7, // 7 days
          path: "/",
        });
        return response;
      }
    }
  }

  // ─── 5. Protect admin API routes ───
  if (pathname.startsWith("/api/admin") && pathname !== "/api/admin/login") {
    const token =
      req.headers.get("authorization")?.replace("Bearer ", "") ||
      req.nextUrl.searchParams.get("key") ||
      req.cookies.get("admin_token")?.value;

    // SHOP_KEY belongs here as well as on the order routes. Adding it only
    // there achieved nothing: this gate runs first, rejected the shop's calls
    // as Unauthorized, and the route never ran — so even the logging added to
    // diagnose it stayed silent. A second credential has to be accepted
    // everywhere the first one is, or it is not a credential.
    const env = process.env as Record<string, string | undefined>;
    const accepted = [env["CRON_SECRET"], env["SHOP_KEY"]].filter(Boolean);
    if (!token || !accepted.includes(token)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  // ─── 5. Pipeline API requires auth ───
  if (pathname.startsWith("/api/pipeline/") && req.method === "POST") {
    const auth = req.headers.get("authorization");
    if (!auth) {
      return NextResponse.json(
        { error: "Authorization header required" },
        { status: 401 }
      );
    }
  }

  // ─── 6. Security headers ───
  const response = NextResponse.next();

  // ─── 6a. CDN caching for public HTML ───
  // Cloudflare does NOT cache HTML by default, so every crawler hit was
  // reaching the origin (the main Railway egress cost). Public pages are
  // identical for all visitors, so let the edge serve them for 10 minutes
  // and keep serving stale copies for an hour while revalidating.
  const isPrivatePath =
    (pathname.startsWith("/guide/") && pathname.endsWith("/advertise")) ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_next/") ||
    // A client's own report. Never a public page, never cacheable.
    pathname.startsWith("/report/") ||
    // an owner's dashboard and a live AI assistant change with every save
    pathname.startsWith("/directory/owner") ||
    pathname.startsWith("/directory/spotlight") ||
    pathname.startsWith("/embed/assistant/");
  // Admin and pipeline endpoints must never be cached, and saying nothing
  // about caching is not the same as saying no.
  //
  // A deletion loop called the same purge URL sixty times. Cloudflare served
  // the first response to all sixty — identical URL, cacheable by whatever
  // rule the zone has — so fifty-nine calls never reached the origin, and
  // every one of them reported 2,000 articles deleted. It very nearly went
  // into a report as 120,000 deletions when the real figure was 4,000. A
  // cached GET that is actually a mutation fails silently and lies about it.
  // /report/<token> belongs here too, and for a worse reason than the others.
  //
  // It is a client's live campaign report, the one thing in this system whose
  // entire value is being current: it fills in as each of the forty-nine
  // newspapers publishes. The route sets no-store. The caching rule below
  // overrode it, because a two-segment path ending in a long string is
  // exactly the shape of an article URL — so isImmutablePage matched the
  // token and Cloudflare held the report for 24 hours, serving it stale for a
  // week. The client watching their campaign go live would have seen
  // yesterday.
  const isControlPath =
    (pathname.startsWith("/guide/") && pathname.endsWith("/advertise")) || // shows the state of a paid order
    pathname.startsWith("/api/admin") ||
    pathname.startsWith("/api/pipeline") ||
    pathname.startsWith("/report/") ||
    pathname.startsWith("/directory/owner") ||
    pathname.startsWith("/directory/spotlight") ||
    pathname.startsWith("/embed/assistant/");
  if (isControlPath) {
    response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
    response.headers.set("CDN-Cache-Control", "no-store");
  }

  if (!isPrivatePath) {
    // An article never changes once published, but a listing does every time
    // something is published into it. Giving both the same ten minutes meant
    // the edge threw away millions of still-perfectly-good article pages: the
    // account serves over a million requests a day at a 10% hit rate, so
    // roughly a million of them reach the origin, which is the Railway bill.
    const long = isImmutablePage(pathname);
    const edgeTtl = long ? 86400 : 600;
    const stale = long ? 604800 : 3600;

    response.headers.set(
      "Cache-Control",
      `public, max-age=0, s-maxage=${edgeTtl}, stale-while-revalidate=${stale}`
    );
    // Cloudflare reads this one: the stored copy while a new one is made, and the last good copy
    // for a day when the server answers with an error
    response.headers.set("CDN-Cache-Control", `public, max-age=${edgeTtl}, stale-while-revalidate=${stale}, stale-if-error=${long ? 604800 : 86400}`);
    // Same URL on 50 different hosts must not share a cache entry.
    response.headers.set("Vary", "Host, Accept-Encoding");
  }

  // the host's technical address is a copy of the papers: Google was crawling it
  if (host.endsWith(".up.railway.app")) response.headers.set("X-Robots-Tag", "noindex");

  // Prevent XSS
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-XSS-Protection", "1; mode=block");

  // Prevent clickjacking
  // the reviews widget is made to be shown inside businesses' own websites
  const embeddable = req.nextUrl.pathname.startsWith("/embed/");
  if (!embeddable) response.headers.set("X-Frame-Options", "SAMEORIGIN");

  // Referrer policy
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");

  // Permissions policy — disable unnecessary browser features
  response.headers.set(
    "Permissions-Policy",
    /^\/guide\/[^/]+\/explore$/.test(pathname) ? "camera=(self), microphone=(self), geolocation=(self), payment=()" : "camera=(), microphone=(self), geolocation=(), payment=()"
  );

  // Strict Transport Security (HTTPS only)
  response.headers.set(
    "Strict-Transport-Security",
    "max-age=31536000; includeSubDomains"
  );

  // Content Security Policy — allow images from Pexels/Unsplash/Pixabay (hotlinking)
  // the affiliate script of the city guide, on the one site that uses it
  const skim = /^(www\.)?florida-expres\.com$/.test((req.headers.get("host") || "").split(":")[0]) && /^\/guide(\/|$)/.test(req.nextUrl.pathname) ? " https://*.skimresources.com" : "";
  response.headers.set(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://www.google-analytics.com https://pagead2.googlesyndication.com https://*.googlesyndication.com https://partner.googleadservices.com https://tpc.googlesyndication.com https://*.doubleclick.net https://adservice.google.com https://static.cloudflareinsights.com${skim}`,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data: https: http:",
      `connect-src 'self' https://www.google-analytics.com https://analytics.google.com https://*.google-analytics.com https://*.analytics.google.com https://region1.google-analytics.com https://pagead2.googlesyndication.com https://*.googlesyndication.com https://*.doubleclick.net https://cloudflareinsights.com${skim}`,
      "frame-src 'self' https://www.openstreetmap.org https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://*.doubleclick.net https://*.googlesyndication.com",
      embeddable ? "frame-ancestors *" : "frame-ancestors 'self'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; ")
  );

  return response;
}

export const config = {
  matcher: [
    // Match all paths except static files and Next.js internals
    "/((?!_next/static|_next/image|main-street-art/|main-street/|pic/|fonts/|favicon.ico|robots.txt|sitemap).*)",
  ],
};
