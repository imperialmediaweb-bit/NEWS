import { BizStoryPage, bizStoryMeta } from "@/lib/biz-story-page";

export const dynamic = "force-dynamic";
export const generateMetadata = () => bizStoryMeta("grand_opening");
export default function Page({ searchParams }: { searchParams: { b?: string; paid?: string } }) {
  return <BizStoryPage mode="grand_opening" slug={searchParams.b} paid={!!searchParams.paid} />;
}
