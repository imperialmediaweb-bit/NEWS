import { IndustryPressPage, industryMeta } from "@/lib/press-industry-page";

export const dynamic = "force-dynamic";
export const generateMetadata = () => industryMeta("startups-tech");
export default function Page() {
  return <IndustryPressPage slug="startups-tech" />;
}
