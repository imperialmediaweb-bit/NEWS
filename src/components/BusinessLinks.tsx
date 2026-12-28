/** One quiet line at the end of the homepage: the pages where companies publish their own news. */
export default function BusinessLinks({ state }: { state: string }) {
  return (
    <nav aria-label="For businesses" className="border-t border-[#dde1ea] bg-white px-4 py-5 text-[14px] text-[#1b2233]">
      <div className="mx-auto flex max-w-[1240px] flex-wrap gap-x-5 gap-y-2">
        <b>For businesses:</b>
        <a href="/press-release" className="font-bold hover:underline">{state} press release distribution</a>
        <a href="/sponsored-posts" className="font-bold hover:underline">Sponsored posts</a>
        <a href="/press-release-cost" className="hover:underline">Press release cost</a>
        <a href="/promote" className="hover:underline">Promote your business</a>
        <a href="/get-recommended-by-chatgpt" className="hover:underline">Get found on ChatGPT</a>
      </div>
    </nav>
  );
}
