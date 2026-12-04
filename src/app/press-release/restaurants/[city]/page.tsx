import { IndustryCityPage, industryCityMeta } from "@/lib/press-industry-page";

export const dynamic = "force-dynamic";
export const generateMetadata = ({ params }: { params: { city: string } }) => industryCityMeta("restaurants", params.city);
export default function Page({ params }: { params: { city: string } }) {
  return <IndustryCityPage slug="restaurants" city={params.city} />;
}
