import { CityServicePage, cityServiceMeta } from "@/lib/city-service-pages";

export const dynamic = "force-dynamic";
export const generateMetadata = ({ params }: { params: { city: string } }) => cityServiceMeta("obituary", params.city);
export default function Page({ params }: { params: { city: string } }) {
  return <CityServicePage kind="obituary" slug={params.city} />;
}
