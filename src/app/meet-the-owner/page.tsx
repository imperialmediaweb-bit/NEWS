import { BizStoryPage, bizStoryMeta } from "@/lib/biz-story-page";

export const dynamic = "force-dynamic";
export const generateMetadata = () => bizStoryMeta("owner_interview");
export default function Page({ searchParams }: { searchParams: { b?: string; paid?: string } }) {
  return <BizStoryPage mode="owner_interview" slug={searchParams.b} paid={!!searchParams.paid} />;
}
