import { ClinicAdminPortal } from "@/components/admin/ClinicAdminPortal";
import { DEFAULT_CLINIC_SLUG } from "@/lib/constants";

export default function AdminPage() {
  return <ClinicAdminPortal slug={DEFAULT_CLINIC_SLUG} />;
}
