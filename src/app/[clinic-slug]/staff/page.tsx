import { StaffPortal } from "@/components/staff/StaffPortal";

export default async function ClinicSlugStaffPage({
  params,
}: {
  params: Promise<{ "clinic-slug": string }>;
}) {
  const { "clinic-slug": clinicSlug } = await params;
  return <StaffPortal slug={clinicSlug} />;
}
