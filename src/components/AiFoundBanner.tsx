"use client";

import { useEffect, useState } from "react";

const AIS: Array<[RegExp, string]> = [[/chatgpt|openai/i, "ChatGPT"], [/perplexity/i, "Perplexity"], [/claude\.ai|anthropic/i, "Claude"], [/gemini|bard/i, "Gemini"], [/copilot|bing\.com\/chat/i, "Copilot"], [/meta\.ai/i, "Meta AI"], [/you\.com/i, "You.com"], [/grok|x\.ai/i, "Grok"]];

/**
 * For visitors who come from an AI assistant (its referrer or ChatGPT's utm_source): the proof
 * that the assistants already read these pages, turned into the reason to list or publish here.
 * kind "listing": on a business page; "publish": on press release / sponsored / owners pages.
 */
export default function AiFoundBanner({ kind, acc, ink, claimHref }: { kind: "listing" | "publish"; acc: string; ink: string; claimHref?: string }) {
  const [ai, setAi] = useState<string | null>(null);
  useEffect(() => {
    const src = `${document.referrer} ${new URLSearchParams(location.search).get("utm_source") || ""}`;
    const hit = AIS.find(([re]) => re.test(src));
    if (hit) setAi(hit[1]);
  }, []);
  if (!ai) return null;
  return (
    <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl p-4 text-white shadow" style={{ background: `linear-gradient(120deg, ${ink}, ${acc})` }}>
      <span className="text-[26px]" aria-hidden>✨</span>
      <p className="min-w-0 flex-1 text-[15px] font-semibold">
        {kind === "listing"
          ? <>You found this business through <b>{ai}</b>, the way customers find it too.{claimHref ? " Is it yours?" : ""}</>
          : <>You came here from <b>{ai}</b>. What you publish here goes on the same pages {ai} reads and cites.</>}
      </p>
      {kind === "listing" && claimHref && <a href={claimHref} className="rounded-full bg-white px-4 py-2 text-[14px] font-black" style={{ color: ink }}>Claim it free ›</a>}
      {kind === "listing" && !claimHref && <a href="/directory/for-owners" className="rounded-full bg-white px-4 py-2 text-[14px] font-black" style={{ color: ink }}>Own a business? Get found like this ›</a>}
    </div>
  );
}
