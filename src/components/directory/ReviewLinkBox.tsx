"use client";
import { useState } from "react";

/** The owner's link to send customers so they can review the business (opens the review form). */
export default function ReviewLinkBox({ url, name }: { url: string; name: string }) {
  const [done, setDone] = useState("");
  const text = `Thanks for choosing ${name}! If you have a minute, an honest review helps us a lot: ${url}`;
  const copy = (v: string, k: string) => navigator.clipboard?.writeText(v).then(() => { setDone(k); setTimeout(() => setDone(""), 2000); });
  return (
    <div className="mt-4 rounded-lg bg-white p-4 text-[15px] shadow-sm ring-1 ring-black/5">
      <b>⭐ Your review link</b> <span className="text-gray-600">Send it to customers after a job; it opens the review form on your page.</span>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <input readOnly value={url} className="min-w-0 flex-1 rounded border border-gray-300 bg-gray-50 px-3 py-2 text-[14px]" onFocus={(e) => e.currentTarget.select()} />
        <button onClick={() => copy(url, "l")} className="rounded-full bg-gray-900 px-4 py-2 text-[14px] font-bold text-white">{done === "l" ? "Copied ✓" : "Copy link"}</button>
        <button onClick={() => copy(text, "t")} className="rounded-full border border-gray-900 px-4 py-2 text-[14px] font-bold">{done === "t" ? "Copied ✓" : "Copy text message"}</button>
      </div>
      <p className="mt-2 text-[12.5px] text-gray-500">Ask every customer, not only happy ones, and never offer anything in return: that keeps reviews honest and within the rules.</p>
    </div>
  );
}
