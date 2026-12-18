import AiFoundBanner from "@/components/AiFoundBanner";

/** On the pages that sell: why being here matters now that customers ask AI assistants. Honest: no promise of placement. */
export default function AiReadyStrip({ acc, ink, siteName }: { acc: string; ink: string; siteName: string }) {
  return (
    <div className="mx-auto my-6 max-w-[1100px] px-4">
      <AiFoundBanner kind="publish" acc={acc} ink={ink} />
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border-2 bg-white p-4" style={{ borderColor: acc }}>
        <span className="text-[24px]" aria-hidden>🤖</span>
        <p className="min-w-0 flex-1 text-[15px] text-gray-800"><b>Customers now ask ChatGPT, Gemini, Perplexity, Claude and Copilot where to go.</b> Be on the pages they read: {siteName} is open to every AI assistant and written so they can read and cite it. Owners already find us through ChatGPT.</p>
      </div>
    </div>
  );
}
