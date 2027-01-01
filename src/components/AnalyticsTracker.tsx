"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Lightweight page view tracker — sends a POST to /api/analytics/track
 * on every page navigation. No cookies, no external scripts.
 */
export default function AnalyticsTracker() {
  const pathname = usePathname();

  // where this visitor first came from (e.g. chatgpt.com), kept 30 days on this
  // device so an order placed later, from another page, still knows its source
  useEffect(() => {
    try {
      const ext = document.referrer && !document.referrer.includes(location.hostname);
      const tagged = /[?&]utm_source=/.test(location.search);
      const old = JSON.parse(localStorage.getItem("first_src") || "null") as { ref: string; page: string; t: number } | null;
      if ((ext || tagged) && (!old || Date.now() - old.t > 30 * 864e5)) localStorage.setItem("first_src", JSON.stringify({ ref: document.referrer, page: location.href, t: Date.now() }));
      const keep = JSON.parse(localStorage.getItem("first_src") || "null");
      if (!sessionStorage.getItem("dir_src")) sessionStorage.setItem("dir_src", JSON.stringify(keep || { ref: document.referrer, page: location.href }));
    } catch {}
  }, []);

  useEffect(() => {
    // Small delay to ensure page has rendered
    const timeout = setTimeout(() => {
      fetch("/api/analytics/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          path: pathname,
          // no referrer (assistants' in-app browsers often send none): keep the utm_source so AI visits are counted
          referrer: document.referrer || (new URLSearchParams(location.search).get("utm_source") ? `utm:${new URLSearchParams(location.search).get("utm_source")}` : ""),
          title: document.title || "",
          wd: !!(navigator as Navigator & { webdriver?: boolean }).webdriver,
        }),
      }).catch(() => {}); // Fire and forget
    }, 500);

    return () => clearTimeout(timeout);
  }, [pathname]);

  // a click on a partner's link (CJ) is counted; the link opens as it is, straight to the store
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.type === "auxclick" && e.button !== 1) return;
      const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a[rel~="sponsored"]'), m = a?.href.match(/^https:\/\/[^/]+\/click-\d+-(\d+)/);
      if (!a || !m || navigator.webdriver) return;
      try {
        const body = JSON.stringify({ link: m[1], spot: new URL(a.href).searchParams.get("sid") || "", path: location.pathname });
        if (!navigator.sendBeacon?.("/api/partner-click", new Blob([body], { type: "application/json" }))) fetch("/api/partner-click", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
      } catch {}
    };
    document.addEventListener("click", onClick, true);
    document.addEventListener("auxclick", onClick, true);
    return () => { document.removeEventListener("click", onClick, true); document.removeEventListener("auxclick", onClick, true); };
  }, []);

  return null;
}
