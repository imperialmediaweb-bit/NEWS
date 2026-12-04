import { IndustryCityPage, industryCityMeta } from "@/lib/press-industry-page";

export const dynamic = "force-dynamic";
export const generateMetadata = ({ params }: { params: { city: string } }) => industryCityMeta("small-business", params.city);
export default function Page({ params }: { params: { city: string } }) {
  return <IndustryCityPage slug="small-business" city={params.city} />;
}
