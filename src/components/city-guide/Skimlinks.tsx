"use client";

import { useEffect } from "react";

const SRC = "https://s.skimresources.com/js/315449X1804340.skimlinks.js";

/** Loads Skimlinks once, as the last thing in <body>, and only after the reader accepts cookies. Links under a "noskim" class are left alone. */
export default function Skimlinks() {
  useEffect(() => {
    const stop = () => clearInterval(timer);
    const load = () => {
      try { if (localStorage.getItem("cookie_consent") !== "accepted") return; } catch { return; }
      stop();
      if (document.querySelector(`script[src="${SRC}"]`)) return;
      const s = document.createElement("script");
      s.type = "text/javascript"; s.src = SRC;
      document.body.appendChild(s);
    };
    // the banner writes the answer in this same tab, which fires no storage event
    const timer = setInterval(load, 1000);
    return stop;
  }, []);
  return null;
}
