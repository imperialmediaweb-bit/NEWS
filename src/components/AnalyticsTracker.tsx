"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Lightweight page view tracker — sends a POST to /api/analytics/track
 * on every page navigation. No cookies, no external scripts.
 */
export default function AnalyticsTracker() {
  const pathname = usePathname();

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

  return null;
}
