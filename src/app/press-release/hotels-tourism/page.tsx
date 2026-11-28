import { IndustryPressPage, industryMeta } from "@/lib/press-industry-page";

export const dynamic = "force-dynamic";
export const generateMetadata = () => industryMeta("hotels-tourism");
export default function Page() {
  return <IndustryPressPage slug="hotels-tourism" />;
}
