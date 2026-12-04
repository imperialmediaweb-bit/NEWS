import { IndustryCityPage, industryCityMeta } from "@/lib/press-industry-page";

export const dynamic = "force-dynamic";
export const generateMetadata = ({ params }: { params: { city: string } }) => industryCityMeta("home-services", params.city);
export default function Page({ params }: { params: { city: string } }) {
  return <IndustryCityPage slug="home-services" city={params.city} />;
}
