import { ClinicCustomerPortal } from "@/components/ClinicCustomerPortal";
import { DEFAULT_CLINIC_SLUG } from "@/lib/constants";

export default function HomePage() {
  return <ClinicCustomerPortal slug={DEFAULT_CLINIC_SLUG} />;
}
