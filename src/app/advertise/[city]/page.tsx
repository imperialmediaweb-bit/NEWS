import { CityServicePage, cityServiceMeta } from "@/lib/city-service-pages";

export const dynamic = "force-dynamic";
export const generateMetadata = ({ params }: { params: { city: string } }) => cityServiceMeta("advertise", params.city);
export default function Page({ params }: { params: { city: string } }) {
  return <CityServicePage kind="advertise" slug={params.city} />;
}
