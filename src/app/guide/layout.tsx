import Skimlinks from "@/components/city-guide/Skimlinks";
import { siteFromHeaders } from "@/lib/topic-page";

/** Every page under /guide. The affiliate script and its notice run on Florida Express only. */
export default function GuideLayout({ children }: { children: React.ReactNode }) {
  return <>{children}{siteFromHeaders().slug === "florida-express" && <Skimlinks />}</>;
}
