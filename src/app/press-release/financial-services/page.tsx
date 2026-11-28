import { IndustryPressPage, industryMeta } from "@/lib/press-industry-page";

export const dynamic = "force-dynamic";
export const generateMetadata = () => industryMeta("financial-services");
export default function Page() {
  return <IndustryPressPage slug="financial-services" />;
}
