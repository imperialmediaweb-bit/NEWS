import { IndustryPressPage, industryMeta } from "@/lib/press-industry-page";

export const dynamic = "force-dynamic";
export const generateMetadata = () => industryMeta("auto-dealers");
export default function Page() {
  return <IndustryPressPage slug="auto-dealers" />;
}
