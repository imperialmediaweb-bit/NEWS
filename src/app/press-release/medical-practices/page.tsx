import { IndustryPressPage, industryMeta } from "@/lib/press-industry-page";

export const dynamic = "force-dynamic";
export const generateMetadata = () => industryMeta("medical-practices");
export default function Page() {
  return <IndustryPressPage slug="medical-practices" />;
}
