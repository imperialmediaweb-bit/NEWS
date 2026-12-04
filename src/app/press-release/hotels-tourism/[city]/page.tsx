import { IndustryCityPage, industryCityMeta } from "@/lib/press-industry-page";

export const dynamic = "force-dynamic";
export const generateMetadata = ({ params }: { params: { city: string } }) => industryCityMeta("hotels-tourism", params.city);
export default function Page({ params }: { params: { city: string } }) {
  return <IndustryCityPage slug="hotels-tourism" city={params.city} />;
}
