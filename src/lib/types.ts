export type ClinicMode = "solo" | "full";

export type SubscriptionStatus = "active" | "trial" | "expired";

export type ClinicOpenStatus = "open" | "delayed" | "closed";

export type TokenStatus =
  | "waiting"
  | "in_cabin"
  | "hold"
  | "missed"
  | "completed";

export type StaffRole = "counter" | "assistant";

export type AttendanceStatus = "present" | "absent";

export type AttendanceMarker = "gps" | "doctor_manual";

export type PayrollStatus = "pending" | "paid";

export interface ClinicProfileInput {
  clinicName: string;
  doctorName: string;
  doctorDegree: string;
  emergencyPhone: string;
  clinicAddress: string;
  mapsUrl: string;
  clinicTimings: string;
  doctorPhotoUrl: string;
  clinicPhotoUrl: string;
}

export interface ClinicRecord extends ClinicProfileInput {
  id: string;
  slug: string;
  mode: ClinicMode;
  subscriptionStatus: SubscriptionStatus;
  subscriptionPlan: string;
  isOpenStatus: ClinicOpenStatus;
  statusNote: string;
  gpsLat: number | null;
  gpsLng: number | null;
  gpsRadiusMeters: number;
  adminPin: string;
  nextTokenNumber: number;
  createdAt: number;
}

export interface ClinicToken {
  id: string;
  clinicId: string;
  tokenNumber: number;
  patientName: string;
  mobileNumber: string;
  status: TokenStatus;
  queuePosition: number;
  holdStartedAt: number | null;
  createdAt: number;
}

export interface ClinicStaff {
  id: string;
  clinicId: string;
  name: string;
  mobileNumber: string;
  role: StaffRole;
  pin: string;
  monthlySalary: number;
  upiId: string;
  isActive: boolean;
  createdAt: number;
}

export interface StaffAttendance {
  id: string;
  clinicId: string;
  staffId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  checkInTime: number | null;
  markedBy: AttendanceMarker;
}

export interface StaffPayroll {
  id: string;
  clinicId: string;
  staffId: string;
  monthYear: string; // YYYY-MM
  presentDays: number;
  absentDays: number;
  netPayable: number;
  paidAmount: number;
  paymentStatus: PayrollStatus;
  paidAt: number | null;
  upiRef: string;
}

export interface ClinicWorkspaceSnapshot {
  clinic: ClinicRecord | null;
  tokens: ClinicToken[];
  staff: ClinicStaff[];
  attendance: StaffAttendance[];
  payroll: StaffPayroll[];
  mode: "supabase" | "local-demo";
  synced: boolean;
  notFound: boolean;
  error: string | null;
}

export interface SuperAdminSnapshot {
  clinics: ClinicRecord[];
  staff: ClinicStaff[];
  mode: "supabase" | "local-demo";
  synced: boolean;
  error: string | null;
}
