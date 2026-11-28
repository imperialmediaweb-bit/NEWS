import { IndustryPressPage, industryMeta } from "@/lib/press-industry-page";

export const dynamic = "force-dynamic";
export const generateMetadata = () => industryMeta("real-estate");
export default function Page() {
  return <IndustryPressPage slug="real-estate" />;
}
