import { ClinicAdminPortal } from "@/components/admin/ClinicAdminPortal";

export default async function ClinicSlugAdminPage({
  params,
}: {
  params: Promise<{ "clinic-slug": string }>;
}) {
  const { "clinic-slug": clinicSlug } = await params;
  return <ClinicAdminPortal slug={clinicSlug} />;
}
