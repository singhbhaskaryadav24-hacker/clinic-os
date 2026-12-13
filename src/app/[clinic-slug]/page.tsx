import { ClinicCustomerPortal } from "@/components/ClinicCustomerPortal";

export default async function ClinicSlugPage({
  params,
}: {
  params: Promise<{ "clinic-slug": string }>;
}) {
  const { "clinic-slug": clinicSlug } = await params;
  return <ClinicCustomerPortal slug={clinicSlug} />;
}
