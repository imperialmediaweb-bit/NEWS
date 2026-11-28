import { IndustryPressPage, industryMeta } from "@/lib/press-industry-page";

export const dynamic = "force-dynamic";
export const generateMetadata = () => industryMeta("small-business");
export default function Page() {
  return <IndustryPressPage slug="small-business" />;
}
