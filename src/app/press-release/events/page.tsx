import { IndustryPressPage, industryMeta } from "@/lib/press-industry-page";

export const dynamic = "force-dynamic";
export const generateMetadata = () => industryMeta("events");
export default function Page() {
  return <IndustryPressPage slug="events" />;
}
