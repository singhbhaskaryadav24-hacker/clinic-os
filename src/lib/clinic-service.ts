import {
  CLINIC_CONFIG,
  DEFAULT_ADMIN_PIN,
  DEFAULT_CLINIC_SLUG,
  HOLD_DURATION_MS,
  LOCAL_STORAGE_KEYS,
} from "./constants";
import { getSupabaseClient, isSupabaseConfigured } from "./supabase";
import {
  AttendanceMarker,
  AttendanceStatus,
  ClinicMode,
  ClinicOpenStatus,
  ClinicProfileInput,
  ClinicRecord,
  ClinicStaff,
  ClinicToken,
  ClinicWorkspaceSnapshot,
  StaffAttendance,
  StaffPayroll,
  StaffRole,
  SubscriptionStatus,
  SuperAdminSnapshot,
} from "./types";

const BROADCAST_CHANNEL = "clinic-os-realtime-v1";

interface DemoDbState {
  clinics: ClinicRecord[];
  tokens: ClinicToken[];
  staff: ClinicStaff[];
  attendance: StaffAttendance[];
  payroll: StaffPayroll[];
}

interface SupabaseClinicRow {
  id: string;
  slug: string;
  clinic_name: string;
  doctor_name: string;
  doctor_degree: string;
  mode: string;
  subscription_status: string;
  subscription_plan: string;
  is_open_status: string;
  status_note: string;
  emergency_phone: string;
  clinic_address: string;
  maps_url: string;
  clinic_timings: string;
  doctor_photo_url: string;
  clinic_photo_url: string;
  gps_lat: number | null;
  gps_lng: number | null;
  gps_radius_meters: number;
  admin_pin: string;
  next_token_number: number;
  created_at: string;
}

interface SupabaseTokenRow {
  id: string;
  clinic_id: string;
  token_number: number;
  patient_name: string;
  mobile_number: string;
  status: string;
  queue_position: number | string;
  hold_started_at: string | null;
  created_at: string;
}

interface SupabaseStaffRow {
  id: string;
  clinic_id: string;
  name: string;
  mobile_number: string;
  role: string;
  pin: string;
  monthly_salary: number | string;
  upi_id: string;
  is_active: boolean;
  created_at: string;
}

interface SupabaseAttendanceRow {
  id: string;
  clinic_id: string;
  staff_id: string;
  date: string;
  status: string;
  check_in_time: string | null;
  marked_by: string;
}

interface SupabasePayrollRow {
  id: string;
  clinic_id: string;
  staff_id: string;
  month_year: string;
  present_days: number;
  absent_days: number;
  net_payable: number | string;
  paid_amount: number | string;
  payment_status: string;
  paid_at: string | null;
  upi_ref: string;
}

function parseTimestampMs(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : null;
}

export function createSeedClinic(now = Date.now()): ClinicRecord {
  return {
    id: "clinic_dr_kanaujia",
    slug: DEFAULT_CLINIC_SLUG,
    clinicName: CLINIC_CONFIG.clinicName,
    doctorName: CLINIC_CONFIG.doctorName,
    doctorDegree: CLINIC_CONFIG.doctorDegree,
    mode: "solo",
    subscriptionStatus: "active",
    subscriptionPlan: "ClinicOS Solo",
    isOpenStatus: "open",
    statusNote: "",
    emergencyPhone: "",
    clinicAddress: "",
    mapsUrl: "",
    clinicTimings: "",
    doctorPhotoUrl: "",
    clinicPhotoUrl: "",
    gpsLat: null,
    gpsLng: null,
    gpsRadiusMeters: CLINIC_CONFIG.defaultGpsRadiusMeters,
    adminPin: DEFAULT_ADMIN_PIN,
    nextTokenNumber: 1,
    createdAt: now,
  };
}

function mapClinicRow(row: SupabaseClinicRow): ClinicRecord {
  return {
    id: row.id,
    slug: row.slug,
    clinicName: row.clinic_name || CLINIC_CONFIG.clinicName,
    doctorName: row.doctor_name || CLINIC_CONFIG.doctorName,
    doctorDegree: row.doctor_degree || "",
    mode: row.mode === "full" ? "full" : "solo",
    subscriptionStatus:
      row.subscription_status === "trial" || row.subscription_status === "expired"
        ? row.subscription_status
        : "active",
    subscriptionPlan: row.subscription_plan || "ClinicOS Solo",
    isOpenStatus:
      row.is_open_status === "delayed" || row.is_open_status === "closed"
        ? row.is_open_status
        : "open",
    statusNote: row.status_note || "",
    emergencyPhone: row.emergency_phone || "",
    clinicAddress: row.clinic_address || "",
    mapsUrl: row.maps_url || "",
    clinicTimings: row.clinic_timings || "",
    doctorPhotoUrl: row.doctor_photo_url || "",
    clinicPhotoUrl: row.clinic_photo_url || "",
    gpsLat: typeof row.gps_lat === "number" ? row.gps_lat : null,
    gpsLng: typeof row.gps_lng === "number" ? row.gps_lng : null,
    gpsRadiusMeters: Number(row.gps_radius_meters ?? 100),
    adminPin: /^\d{4}$/.test(row.admin_pin || "")
      ? row.admin_pin
      : DEFAULT_ADMIN_PIN,
    nextTokenNumber: Math.max(1, Number(row.next_token_number ?? 1)),
    createdAt: parseTimestampMs(row.created_at) ?? Date.now(),
  };
}

function mapTokenRow(row: SupabaseTokenRow): ClinicToken {
  const status =
    row.status === "waiting" ||
    row.status === "in_cabin" ||
    row.status === "hold" ||
    row.status === "missed" ||
    row.status === "completed"
      ? row.status
      : "waiting";

  return {
    id: row.id,
    clinicId: row.clinic_id,
    tokenNumber: Number(row.token_number ?? 1),
    patientName: String(row.patient_name ?? ""),
    mobileNumber: String(row.mobile_number ?? ""),
    status,
    queuePosition: Number(row.queue_position ?? Date.now()),
    holdStartedAt: parseTimestampMs(row.hold_started_at),
    createdAt: parseTimestampMs(row.created_at) ?? Date.now(),
  };
}

function mapStaffRow(row: SupabaseStaffRow): ClinicStaff {
  return {
    id: row.id,
    clinicId: row.clinic_id,
    name: row.name,
    mobileNumber: row.mobile_number,
    role: row.role === "counter" ? "counter" : "assistant",
    pin: row.pin,
    monthlySalary: Number(row.monthly_salary ?? 0),
    upiId: row.upi_id || "",
    isActive: Boolean(row.is_active),
    createdAt: parseTimestampMs(row.created_at) ?? Date.now(),
  };
}

function mapAttendanceRow(row: SupabaseAttendanceRow): StaffAttendance {
  return {
    id: row.id,
    clinicId: row.clinic_id,
    staffId: row.staff_id,
    date: row.date,
    status: row.status === "absent" ? "absent" : "present",
    checkInTime: parseTimestampMs(row.check_in_time),
    markedBy: row.marked_by === "gps" ? "gps" : "doctor_manual",
  };
}

function mapPayrollRow(row: SupabasePayrollRow): StaffPayroll {
  return {
    id: row.id,
    clinicId: row.clinic_id,
    staffId: row.staff_id,
    monthYear: row.month_year,
    presentDays: Number(row.present_days ?? 0),
    absentDays: Number(row.absent_days ?? 0),
    netPayable: Number(row.net_payable ?? 0),
    paidAmount: Number(row.paid_amount ?? 0),
    paymentStatus: row.payment_status === "paid" ? "paid" : "pending",
    paidAt: parseTimestampMs(row.paid_at),
    upiRef: row.upi_ref || "",
  };
}

function readDemoDb(): DemoDbState {
  if (typeof window === "undefined") {
    return {
      clinics: [createSeedClinic()],
      tokens: [],
      staff: [],
      attendance: [],
      payroll: [],
    };
  }
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEYS.DEMO_DB);
    if (!raw) {
      const seeded: DemoDbState = {
        clinics: [createSeedClinic()],
        tokens: [],
        staff: [],
        attendance: [],
        payroll: [],
      };
      window.localStorage.setItem(
        LOCAL_STORAGE_KEYS.DEMO_DB,
        JSON.stringify(seeded)
      );
      return seeded;
    }
    const parsed = JSON.parse(raw) as Partial<DemoDbState>;
    const clinics =
      Array.isArray(parsed.clinics) && parsed.clinics.length > 0
        ? parsed.clinics
        : [createSeedClinic()];
    return {
      clinics,
      tokens: Array.isArray(parsed.tokens) ? parsed.tokens : [],
      staff: Array.isArray(parsed.staff) ? parsed.staff : [],
      attendance: Array.isArray(parsed.attendance) ? parsed.attendance : [],
      payroll: Array.isArray(parsed.payroll) ? parsed.payroll : [],
    };
  } catch {
    return {
      clinics: [createSeedClinic()],
      tokens: [],
      staff: [],
      attendance: [],
      payroll: [],
    };
  }
}

function writeDemoDb(next: DemoDbState): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LOCAL_STORAGE_KEYS.DEMO_DB, JSON.stringify(next));
  if ("BroadcastChannel" in window) {
    try {
      const ch = new BroadcastChannel(BROADCAST_CHANNEL);
      ch.postMessage({ type: "CLINIC_OS_SYNC", at: Date.now() });
      ch.close();
    } catch {
      // Ignore BroadcastChannel errors
    }
  }
  window.dispatchEvent(new CustomEvent("clinic-os-demo-update"));
}

function readCachedClinicSnapshot(slug: string): ClinicWorkspaceSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(
      `${LOCAL_STORAGE_KEYS.CACHED_SNAPSHOT_PREFIX}${slug}`
    );
    if (!raw) return null;
    return JSON.parse(raw) as ClinicWorkspaceSnapshot;
  } catch {
    return null;
  }
}

function writeCachedClinicSnapshot(
  slug: string,
  snapshot: ClinicWorkspaceSnapshot
): void {
  if (typeof window === "undefined" || !snapshot.clinic) return;
  try {
    window.localStorage.setItem(
      `${LOCAL_STORAGE_KEYS.CACHED_SNAPSHOT_PREFIX}${slug}`,
      JSON.stringify(snapshot)
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function subscribeToClinicWorkspace(
  slug: string,
  callback: (snapshot: ClinicWorkspaceSnapshot) => void
): () => void {
  const cleanSlug = slug.trim().toLowerCase() || DEFAULT_CLINIC_SLUG;
  const supabase = getSupabaseClient();

  if (!supabase || !isSupabaseConfigured()) {
    const emit = () => {
      const db = readDemoDb();
      const clinic = db.clinics.find((c) => c.slug === cleanSlug) ?? null;
      if (!clinic) {
        callback({
          clinic: null,
          tokens: [],
          staff: [],
          attendance: [],
          payroll: [],
          mode: "local-demo",
          synced: true,
          notFound: true,
          error: null,
        });
        return;
      }
      callback({
        clinic,
        tokens: db.tokens.filter((t) => t.clinicId === clinic.id),
        staff: db.staff.filter((s) => s.clinicId === clinic.id),
        attendance: db.attendance.filter((a) => a.clinicId === clinic.id),
        payroll: db.payroll.filter((p) => p.clinicId === clinic.id),
        mode: "local-demo",
        synced: true,
        notFound: false,
        error: null,
      });
    };

    emit();

    const onStorage = (e: StorageEvent) => {
      if (e.key === LOCAL_STORAGE_KEYS.DEMO_DB) emit();
    };
    const onLocal = () => emit();
    window.addEventListener("storage", onStorage);
    window.addEventListener("clinic-os-demo-update", onLocal);

    let channel: BroadcastChannel | null = null;
    if ("BroadcastChannel" in window) {
      try {
        channel = new BroadcastChannel(BROADCAST_CHANNEL);
        channel.onmessage = () => emit();
      } catch {
        channel = null;
      }
    }

    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("clinic-os-demo-update", onLocal);
      if (channel) channel.close();
    };
  }

  let disposed = false;
  let activeClinicId: string | null = null;
  let realtimeChannel: ReturnType<typeof supabase.channel> | null = null;

  const cached = readCachedClinicSnapshot(cleanSlug);
  if (cached) {
    callback({ ...cached, synced: false, error: null });
  }

  const fetchWorkspace = async () => {
    const { data: clinicRow, error: clinicErr } = await supabase
      .from("clinics")
      .select("*")
      .eq("slug", cleanSlug)
      .maybeSingle<SupabaseClinicRow>();

    if (disposed) return;

    if (clinicErr) {
      callback({
        clinic: cached?.clinic ?? null,
        tokens: cached?.tokens ?? [],
        staff: cached?.staff ?? [],
        attendance: cached?.attendance ?? [],
        payroll: cached?.payroll ?? [],
        mode: "supabase",
        synced: false,
        notFound: false,
        error: clinicErr.message,
      });
      return;
    }

    if (!clinicRow) {
      callback({
        clinic: null,
        tokens: [],
        staff: [],
        attendance: [],
        payroll: [],
        mode: "supabase",
        synced: true,
        notFound: true,
        error: null,
      });
      return;
    }

    const clinic = mapClinicRow(clinicRow);
    const [tokensRes, staffRes, attendanceRes, payrollRes] = await Promise.all([
      supabase
        .from("tokens")
        .select("*")
        .eq("clinic_id", clinic.id)
        .order("queue_position", { ascending: true })
        .returns<SupabaseTokenRow[]>(),
      supabase
        .from("clinic_staff")
        .select("*")
        .eq("clinic_id", clinic.id)
        .order("created_at", { ascending: true })
        .returns<SupabaseStaffRow[]>(),
      supabase
        .from("staff_attendance")
        .select("*")
        .eq("clinic_id", clinic.id)
        .returns<SupabaseAttendanceRow[]>(),
      supabase
        .from("staff_payroll")
        .select("*")
        .eq("clinic_id", clinic.id)
        .returns<SupabasePayrollRow[]>(),
    ]);

    if (disposed) return;

    const nextSnap: ClinicWorkspaceSnapshot = {
      clinic,
      tokens: (tokensRes.data ?? []).map(mapTokenRow),
      staff: (staffRes.data ?? []).map(mapStaffRow),
      attendance: (attendanceRes.data ?? []).map(mapAttendanceRow),
      payroll: (payrollRes.data ?? []).map(mapPayrollRow),
      mode: "supabase",
      synced: true,
      notFound: false,
      error:
        tokensRes.error?.message ||
        staffRes.error?.message ||
        attendanceRes.error?.message ||
        payrollRes.error?.message ||
        null,
    };

    writeCachedClinicSnapshot(cleanSlug, nextSnap);
    callback(nextSnap);

    if (activeClinicId !== clinic.id) {
      activeClinicId = clinic.id;
      if (realtimeChannel) {
        supabase.removeChannel(realtimeChannel);
      }
      realtimeChannel = supabase
        .channel(`clinic-os-${cleanSlug}-${clinic.id}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "clinics",
            filter: `id=eq.${clinic.id}`,
          },
          () => {
            fetchWorkspace().catch(() => {});
          }
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "tokens",
            filter: `clinic_id=eq.${clinic.id}`,
          },
          () => {
            fetchWorkspace().catch(() => {});
          }
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "clinic_staff",
            filter: `clinic_id=eq.${clinic.id}`,
          },
          () => {
            fetchWorkspace().catch(() => {});
          }
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "staff_attendance",
            filter: `clinic_id=eq.${clinic.id}`,
          },
          () => {
            fetchWorkspace().catch(() => {});
          }
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "staff_payroll",
            filter: `clinic_id=eq.${clinic.id}`,
          },
          () => {
            fetchWorkspace().catch(() => {});
          }
        )
        .subscribe();
    }
  };

  fetchWorkspace().catch(() => {});

  const onVisibility = () => {
    if (document.visibilityState === "visible") {
      fetchWorkspace().catch(() => {});
    }
  };
  document.addEventListener("visibilitychange", onVisibility);

  return () => {
    disposed = true;
    document.removeEventListener("visibilitychange", onVisibility);
    if (realtimeChannel) {
      supabase.removeChannel(realtimeChannel);
    }
  };
}

export function subscribeToSuperAdmin(
  callback: (snapshot: SuperAdminSnapshot) => void
): () => void {
  const supabase = getSupabaseClient();
  if (!supabase || !isSupabaseConfigured()) {
    const emit = () => {
      const db = readDemoDb();
      callback({
        clinics: db.clinics,
        staff: db.staff,
        mode: "local-demo",
        synced: true,
        error: null,
      });
    };
    emit();

    const onStorage = (e: StorageEvent) => {
      if (e.key === LOCAL_STORAGE_KEYS.DEMO_DB) emit();
    };
    const onLocal = () => emit();
    window.addEventListener("storage", onStorage);
    window.addEventListener("clinic-os-demo-update", onLocal);

    let channel: BroadcastChannel | null = null;
    if ("BroadcastChannel" in window) {
      try {
        channel = new BroadcastChannel(BROADCAST_CHANNEL);
        channel.onmessage = () => emit();
      } catch {
        channel = null;
      }
    }

    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("clinic-os-demo-update", onLocal);
      if (channel) channel.close();
    };
  }

  let disposed = false;
  const fetchAll = async () => {
    const [clinicsRes, staffRes] = await Promise.all([
      supabase
        .from("clinics")
        .select("*")
        .order("created_at", { ascending: true })
        .returns<SupabaseClinicRow[]>(),
      supabase
        .from("clinic_staff")
        .select("*")
        .order("created_at", { ascending: true })
        .returns<SupabaseStaffRow[]>(),
    ]);
    if (disposed) return;

    callback({
      clinics: (clinicsRes.data ?? []).map(mapClinicRow),
      staff: (staffRes.data ?? []).map(mapStaffRow),
      mode: "supabase",
      synced: true,
      error: clinicsRes.error?.message || staffRes.error?.message || null,
    });
  };

  fetchAll().catch(() => {});

  const ch = supabase
    .channel("clinic-os-super-admin")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "clinics" },
      () => fetchAll().catch(() => {})
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "clinic_staff" },
      () => fetchAll().catch(() => {})
    )
    .subscribe();

  return () => {
    disposed = true;
    supabase.removeChannel(ch);
  };
}

// ============================================================
// SUPER ADMIN ACTIONS
// ============================================================

export interface CreateClinicInput {
  slug: string;
  clinicName: string;
  doctorName: string;
  doctorDegree: string;
  mode: ClinicMode;
  subscriptionStatus: SubscriptionStatus;
  adminPin: string;
}

export async function createClinic(
  input: CreateClinicInput
): Promise<ClinicRecord> {
  const cleanSlug = input.slug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-|-$/g, "");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanSlug)) {
    throw new Error("सही स्लग दर्ज करें (उदा. sharma-clinic)।");
  }
  if (!/^\d{4}$/.test(input.adminPin)) {
    throw new Error("Admin PIN ठीक 4 अंकों का होना चाहिए।");
  }
  if (input.clinicName.trim().length < 2 || input.doctorName.trim().length < 2) {
    throw new Error("कृपया क्लिनिक और डॉक्टर का पूरा नाम दर्ज करें।");
  }

  const now = Date.now();
  const plan = input.mode === "full" ? "ClinicOS Pro" : "ClinicOS Solo";
  const supabase = getSupabaseClient();

  if (!supabase || !isSupabaseConfigured()) {
    const db = readDemoDb();
    if (db.clinics.some((c) => c.slug === cleanSlug)) {
      throw new Error(`'${cleanSlug}' स्लग पहले से मौजूद है।`);
    }
    const created: ClinicRecord = {
      ...createSeedClinic(now),
      id: `clinic_${now}_${Math.random().toString(36).slice(2, 6)}`,
      slug: cleanSlug,
      clinicName: input.clinicName.trim(),
      doctorName: input.doctorName.trim(),
      doctorDegree: input.doctorDegree.trim(),
      mode: input.mode,
      subscriptionStatus: input.subscriptionStatus,
      subscriptionPlan: plan,
      adminPin: input.adminPin,
    };
    writeDemoDb({ ...db, clinics: [...db.clinics, created] });
    return created;
  }

  const { data, error } = await supabase
    .from("clinics")
    .insert({
      slug: cleanSlug,
      clinic_name: input.clinicName.trim(),
      doctor_name: input.doctorName.trim(),
      doctor_degree: input.doctorDegree.trim(),
      mode: input.mode,
      subscription_status: input.subscriptionStatus,
      subscription_plan: plan,
      admin_pin: input.adminPin,
    })
    .select("*")
    .single<SupabaseClinicRow>();

  if (error || !data) {
    throw new Error(error?.message || "नया क्लिनिक बनाने में समस्या आई।");
  }
  return mapClinicRow(data);
}

export async function updateClinicMode(
  clinicId: string,
  mode: ClinicMode
): Promise<void> {
  const plan = mode === "full" ? "ClinicOS Pro" : "ClinicOS Solo";
  const supabase = getSupabaseClient();
  if (!supabase || !isSupabaseConfigured()) {
    const db = readDemoDb();
    writeDemoDb({
      ...db,
      clinics: db.clinics.map((c) =>
        c.id === clinicId ? { ...c, mode, subscriptionPlan: plan } : c
      ),
    });
    return;
  }

  const { error } = await supabase
    .from("clinics")
    .update({ mode, subscription_plan: plan })
    .eq("id", clinicId);
  if (error) throw new Error(error.message);
}

export async function updateClinicSubscription(
  clinicId: string,
  subscriptionStatus: SubscriptionStatus,
  subscriptionPlan?: string
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase || !isSupabaseConfigured()) {
    const db = readDemoDb();
    writeDemoDb({
      ...db,
      clinics: db.clinics.map((c) =>
        c.id === clinicId
          ? {
              ...c,
              subscriptionStatus,
              subscriptionPlan: subscriptionPlan || c.subscriptionPlan,
            }
          : c
      ),
    });
    return;
  }

  const payload: Record<string, string> = {
    subscription_status: subscriptionStatus,
  };
  if (subscriptionPlan) payload.subscription_plan = subscriptionPlan;

  const { error } = await supabase
    .from("clinics")
    .update(payload)
    .eq("id", clinicId);
  if (error) throw new Error(error.message);
}

// ============================================================
// CLINIC SETTINGS, STATUS & GPS LOCK
// ============================================================

export async function updateClinicOpenStatus(
  clinicId: string,
  isOpenStatus: ClinicOpenStatus,
  statusNote: string
): Promise<void> {
  const cleanNote = statusNote.trim();
  const supabase = getSupabaseClient();

  if (!supabase || !isSupabaseConfigured()) {
    const db = readDemoDb();
    writeDemoDb({
      ...db,
      clinics: db.clinics.map((c) =>
        c.id === clinicId ? { ...c, isOpenStatus, statusNote: cleanNote } : c
      ),
    });
    return;
  }

  const { error } = await supabase
    .from("clinics")
    .update({ is_open_status: isOpenStatus, status_note: cleanNote })
    .eq("id", clinicId);
  if (error) throw new Error(error.message);
}

export async function updateClinicProfile(
  clinicId: string,
  profile: ClinicProfileInput
): Promise<void> {
  const cleaned: ClinicProfileInput = {
    clinicName: profile.clinicName.trim() || CLINIC_CONFIG.clinicName,
    doctorName: profile.doctorName.trim() || CLINIC_CONFIG.doctorName,
    doctorDegree: profile.doctorDegree.trim(),
    emergencyPhone: profile.emergencyPhone.trim(),
    clinicAddress: profile.clinicAddress.trim(),
    mapsUrl: profile.mapsUrl.trim(),
    clinicTimings: profile.clinicTimings.trim(),
    doctorPhotoUrl: profile.doctorPhotoUrl.trim(),
    clinicPhotoUrl: profile.clinicPhotoUrl.trim(),
  };

  const supabase = getSupabaseClient();
  if (!supabase || !isSupabaseConfigured()) {
    const db = readDemoDb();
    writeDemoDb({
      ...db,
      clinics: db.clinics.map((c) =>
        c.id === clinicId ? { ...c, ...cleaned } : c
      ),
    });
    return;
  }

  const { error } = await supabase
    .from("clinics")
    .update({
      clinic_name: cleaned.clinicName,
      doctor_name: cleaned.doctorName,
      doctor_degree: cleaned.doctorDegree,
      emergency_phone: cleaned.emergencyPhone,
      clinic_address: cleaned.clinicAddress,
      maps_url: cleaned.mapsUrl,
      clinic_timings: cleaned.clinicTimings,
      doctor_photo_url: cleaned.doctorPhotoUrl,
      clinic_photo_url: cleaned.clinicPhotoUrl,
    })
    .eq("id", clinicId);
  if (error) throw new Error(error.message);
}

export async function updateClinicGps(
  clinicId: string,
  gpsLat: number,
  gpsLng: number,
  gpsRadiusMeters = 100
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase || !isSupabaseConfigured()) {
    const db = readDemoDb();
    writeDemoDb({
      ...db,
      clinics: db.clinics.map((c) =>
        c.id === clinicId
          ? { ...c, gpsLat, gpsLng, gpsRadiusMeters }
          : c
      ),
    });
    return;
  }

  const { error } = await supabase
    .from("clinics")
    .update({
      gps_lat: gpsLat,
      gps_lng: gpsLng,
      gps_radius_meters: gpsRadiusMeters,
    })
    .eq("id", clinicId);
  if (error) throw new Error(error.message);
}

export async function updateClinicAdminPin(
  clinicId: string,
  newPin: string
): Promise<void> {
  if (!/^\d{4}$/.test(newPin)) {
    throw new Error("PIN ठीक 4 अंकों का होना चाहिए।");
  }
  const supabase = getSupabaseClient();
  if (!supabase || !isSupabaseConfigured()) {
    const db = readDemoDb();
    writeDemoDb({
      ...db,
      clinics: db.clinics.map((c) =>
        c.id === clinicId ? { ...c, adminPin: newPin } : c
      ),
    });
    return;
  }

  const { error } = await supabase
    .from("clinics")
    .update({ admin_pin: newPin })
    .eq("id", clinicId);
  if (error) throw new Error(error.message);
}

// ============================================================
// QUEUE & TOKEN OPERATIONS (SCOPED BY clinicId)
// ============================================================

export async function bookClinicToken(input: {
  clinicId: string;
  patientName: string;
  mobileNumber: string;
}): Promise<ClinicToken> {
  const cleanName = input.patientName.trim();
  const cleanMobile = input.mobileNumber.replace(/\D/g, "");

  if (cleanName.length < 2) {
    throw new Error("कृपया मरीज़ का पूरा नाम लिखें (कम से कम 2 अक्षर)।");
  }
  if (!/^\d{10}$/.test(cleanMobile)) {
    throw new Error("कृपया 10 अंकों का सही मोबाइल नंबर दर्ज करें।");
  }

  const now = Date.now();
  const supabase = getSupabaseClient();

  if (!supabase || !isSupabaseConfigured()) {
    const db = readDemoDb();
    const clinic = db.clinics.find((c) => c.id === input.clinicId);
    if (!clinic) throw new Error("क्लिनिक नहीं मिला।");
    if (clinic.subscriptionStatus === "expired") {
      throw new Error("इस क्लिनिक की सदस्यता समाप्त हो चुकी है।");
    }
    if (clinic.isOpenStatus === "closed") {
      throw new Error(
        "अभी क्लिनिक बंद है। क्लिनिक खुलने पर ही नया टोकन लगेगा।"
      );
    }

    const waitingPositions = db.tokens
      .filter((t) => t.clinicId === clinic.id && t.status === "waiting")
      .map((t) => t.queuePosition);
    const maxPos =
      waitingPositions.length > 0 ? Math.max(...waitingPositions) : now;

    const newToken: ClinicToken = {
      id: `tok_${now}_${Math.random().toString(36).slice(2, 7)}`,
      clinicId: clinic.id,
      tokenNumber: clinic.nextTokenNumber,
      patientName: cleanName,
      mobileNumber: cleanMobile,
      status: "waiting",
      queuePosition: Math.max(now, maxPos + 1000),
      holdStartedAt: null,
      createdAt: now,
    };

    writeDemoDb({
      ...db,
      tokens: [...db.tokens, newToken],
      clinics: db.clinics.map((c) =>
        c.id === clinic.id
          ? { ...c, nextTokenNumber: clinic.nextTokenNumber + 1 }
          : c
      ),
    });

    return newToken;
  }

  const { data, error } = await supabase.rpc("book_clinic_token", {
    p_clinic_id: input.clinicId,
    p_patient_name: cleanName,
    p_mobile_number: cleanMobile,
  });

  if (error || !data) {
    throw new Error(error?.message || "टोकन बुक करने में समस्या आई।");
  }
  return mapTokenRow(data as SupabaseTokenRow);
}

export async function completeAndNextClinic(clinicId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase || !isSupabaseConfigured()) {
    const db = readDemoDb();
    const waiting = db.tokens
      .filter((t) => t.clinicId === clinicId && t.status === "waiting")
      .sort(
        (a, b) => a.queuePosition - b.queuePosition || a.tokenNumber - b.tokenNumber
      );
    const nextWaiting = waiting[0] ?? null;

    writeDemoDb({
      ...db,
      tokens: db.tokens.map((t) => {
        if (t.clinicId !== clinicId) return t;
        if (t.status === "in_cabin") return { ...t, status: "completed" };
        if (nextWaiting && t.id === nextWaiting.id) {
          return { ...t, status: "in_cabin" };
        }
        return t;
      }),
    });
    return;
  }

  const { error } = await supabase.rpc("complete_and_next_clinic", {
    p_clinic_id: clinicId,
  });
  if (error) throw new Error(error.message);
}

export async function putCurrentOnHoldClinic(clinicId: string): Promise<void> {
  const now = Date.now();
  const supabase = getSupabaseClient();
  if (!supabase || !isSupabaseConfigured()) {
    const db = readDemoDb();
    const inCabin = db.tokens.find(
      (t) => t.clinicId === clinicId && t.status === "in_cabin"
    );
    if (!inCabin) throw new Error("अभी केबिन में कोई मरीज़ नहीं है।");

    const waiting = db.tokens
      .filter((t) => t.clinicId === clinicId && t.status === "waiting")
      .sort(
        (a, b) => a.queuePosition - b.queuePosition || a.tokenNumber - b.tokenNumber
      );
    const nextWaiting = waiting[0] ?? null;

    writeDemoDb({
      ...db,
      tokens: db.tokens.map((t) => {
        if (t.clinicId !== clinicId) return t;
        if (t.id === inCabin.id) {
          return { ...t, status: "hold", holdStartedAt: now };
        }
        if (nextWaiting && t.id === nextWaiting.id) {
          return { ...t, status: "in_cabin" };
        }
        return t;
      }),
    });
    return;
  }

  const { error } = await supabase.rpc("put_current_on_hold_clinic", {
    p_clinic_id: clinicId,
  });
  if (error) throw new Error(error.message);
}

export async function putWaitingTokenOnHoldClinic(
  clinicId: string,
  tokenId: string
): Promise<void> {
  const now = Date.now();
  const supabase = getSupabaseClient();
  if (!supabase || !isSupabaseConfigured()) {
    const db = readDemoDb();
    writeDemoDb({
      ...db,
      tokens: db.tokens.map((t) =>
        t.id === tokenId && t.clinicId === clinicId && t.status === "waiting"
          ? { ...t, status: "hold", holdStartedAt: now }
          : t
      ),
    });
    return;
  }

  const { error } = await supabase
    .from("tokens")
    .update({ status: "hold", hold_started_at: new Date(now).toISOString() })
    .eq("clinic_id", clinicId)
    .eq("id", tokenId)
    .eq("status", "waiting");
  if (error) throw new Error(error.message);
}

export async function restoreHoldTokenClinic(
  clinicId: string,
  tokenId: string
): Promise<void> {
  const now = Date.now();
  const supabase = getSupabaseClient();
  if (!supabase || !isSupabaseConfigured()) {
    const db = readDemoDb();
    const target = db.tokens.find(
      (t) => t.id === tokenId && t.clinicId === clinicId && t.status === "hold"
    );
    if (!target) throw new Error("यह टोकन होल्ड लिस्ट में नहीं मिला।");
    if (
      target.holdStartedAt !== null &&
      now - target.holdStartedAt >= HOLD_DURATION_MS
    ) {
      throw new Error("30 मिनट पूरे होने के कारण यह टोकन होल्ड से हट चुका है।");
    }

    const waitingPositions = db.tokens
      .filter((t) => t.clinicId === clinicId && t.status === "waiting")
      .map((t) => t.queuePosition);
    const minPos =
      waitingPositions.length > 0 ? Math.min(...waitingPositions) : now;

    writeDemoDb({
      ...db,
      tokens: db.tokens.map((t) =>
        t.id === tokenId && t.clinicId === clinicId
          ? {
              ...t,
              status: "waiting",
              queuePosition: minPos - 1000,
              holdStartedAt: null,
            }
          : t
      ),
    });
    return;
  }

  const { error } = await supabase.rpc("restore_hold_token_clinic", {
    p_clinic_id: clinicId,
    p_token_id: tokenId,
  });
  if (error) throw new Error(error.message);
}

/**
 * Counter Staff (Full Mode): Inserts returning missed/hold patient
 * into the active waiting queue right after the next 2 waiting patients.
 */
export async function requeueMissedAfterTwo(
  clinicId: string,
  tokenId: string
): Promise<void> {
  const now = Date.now();
  const supabase = getSupabaseClient();
  if (!supabase || !isSupabaseConfigured()) {
    const db = readDemoDb();
    const waiting = db.tokens
      .filter((t) => t.clinicId === clinicId && t.status === "waiting")
      .sort(
        (a, b) => a.queuePosition - b.queuePosition || a.tokenNumber - b.tokenNumber
      );

    let newPos = now;
    if (waiting.length === 0) {
      newPos = now;
    } else if (waiting.length <= 2) {
      newPos = Math.max(now, waiting[waiting.length - 1].queuePosition + 1000);
    } else {
      newPos = (waiting[1].queuePosition + waiting[2].queuePosition) / 2;
    }

    writeDemoDb({
      ...db,
      tokens: db.tokens.map((t) =>
        t.id === tokenId && t.clinicId === clinicId
          ? {
              ...t,
              status: "waiting",
              queuePosition: newPos,
              holdStartedAt: null,
            }
          : t
      ),
    });
    return;
  }

  const { error } = await supabase.rpc("requeue_missed_after_two", {
    p_clinic_id: clinicId,
    p_token_id: tokenId,
  });
  if (error) throw new Error(error.message);
}

export async function sweepExpiredHoldsClinic(
  clinicId: string,
  mode: ClinicMode,
  expiredIds: string[]
): Promise<void> {
  if (expiredIds.length === 0) return;
  const supabase = getSupabaseClient();

  if (!supabase || !isSupabaseConfigured()) {
    const db = readDemoDb();
    const expiredSet = new Set(expiredIds);
    const nextTokens =
      mode === "solo"
        ? db.tokens.filter(
            (t) => !(t.clinicId === clinicId && expiredSet.has(t.id))
          )
        : db.tokens.map((t) =>
            t.clinicId === clinicId && expiredSet.has(t.id)
              ? { ...t, status: "missed" as const }
              : t
          );
    writeDemoDb({ ...db, tokens: nextTokens });
    return;
  }

  const { error } = await supabase.rpc("sweep_expired_holds_clinic", {
    p_clinic_id: clinicId,
  });
  if (error) {
    const cutoffIso = new Date(Date.now() - HOLD_DURATION_MS).toISOString();
    if (mode === "solo") {
      await supabase
        .from("tokens")
        .delete()
        .eq("clinic_id", clinicId)
        .eq("status", "hold")
        .lte("hold_started_at", cutoffIso);
    } else {
      await supabase
        .from("tokens")
        .update({ status: "missed" })
        .eq("clinic_id", clinicId)
        .eq("status", "hold")
        .lte("hold_started_at", cutoffIso);
    }
  }
}

export async function deleteClinicToken(
  clinicId: string,
  tokenId: string
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase || !isSupabaseConfigured()) {
    const db = readDemoDb();
    writeDemoDb({
      ...db,
      tokens: db.tokens.filter(
        (t) => !(t.clinicId === clinicId && t.id === tokenId)
      ),
    });
    return;
  }

  const { error } = await supabase
    .from("tokens")
    .delete()
    .eq("clinic_id", clinicId)
    .eq("id", tokenId);
  if (error) throw new Error(error.message);
}

export async function resetDayClinic(clinicId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase || !isSupabaseConfigured()) {
    const db = readDemoDb();
    writeDemoDb({
      ...db,
      tokens: db.tokens.filter((t) => t.clinicId !== clinicId),
      clinics: db.clinics.map((c) =>
        c.id === clinicId ? { ...c, nextTokenNumber: 1 } : c
      ),
    });
    return;
  }

  const { error } = await supabase.rpc("reset_day_clinic", {
    p_clinic_id: clinicId,
  });
  if (error) throw new Error(error.message);
}

// ============================================================
// STAFF, GPS ATTENDANCE & PAYROLL ACTIONS (FULL MODE)
// ============================================================

export interface UpsertStaffInput {
  id?: string;
  clinicId: string;
  name: string;
  mobileNumber: string;
  role: StaffRole;
  pin: string;
  monthlySalary: number;
  upiId: string;
}

export async function upsertClinicStaff(
  input: UpsertStaffInput
): Promise<ClinicStaff> {
  const cleanName = input.name.trim();
  const cleanMobile = input.mobileNumber.replace(/\D/g, "");
  if (cleanName.length < 2) {
    throw new Error("स्टाफ का पूरा नाम दर्ज करें।");
  }
  if (!/^\d{10}$/.test(cleanMobile)) {
    throw new Error("10 अंकों का सही मोबाइल नंबर दर्ज करें।");
  }
  if (!/^\d{4}$/.test(input.pin)) {
    throw new Error("स्टाफ लॉगिन PIN ठीक 4 अंकों का होना चाहिए।");
  }
  if (input.monthlySalary < 0 || !Number.isFinite(input.monthlySalary)) {
    throw new Error("सही मासिक वेतन दर्ज करें।");
  }

  const now = Date.now();
  const supabase = getSupabaseClient();

  if (!supabase || !isSupabaseConfigured()) {
    const db = readDemoDb();
    const duplicate = db.staff.find(
      (s) =>
        s.clinicId === input.clinicId &&
        s.mobileNumber === cleanMobile &&
        s.id !== input.id
    );
    if (duplicate) {
      throw new Error("इस मोबाइल नंबर से स्टाफ पहले से मौजूद है।");
    }

    if (input.id) {
      let updatedStaff: ClinicStaff | null = null;
      const nextStaff = db.staff.map((s) => {
        if (s.id !== input.id) return s;
        updatedStaff = {
          ...s,
          name: cleanName,
          mobileNumber: cleanMobile,
          role: input.role,
          pin: input.pin,
          monthlySalary: input.monthlySalary,
          upiId: input.upiId.trim(),
        };
        return updatedStaff;
      });
      writeDemoDb({ ...db, staff: nextStaff });
      if (!updatedStaff) throw new Error("स्टाफ नहीं मिला।");
      return updatedStaff;
    }

    const created: ClinicStaff = {
      id: `stf_${now}_${Math.random().toString(36).slice(2, 6)}`,
      clinicId: input.clinicId,
      name: cleanName,
      mobileNumber: cleanMobile,
      role: input.role,
      pin: input.pin,
      monthlySalary: input.monthlySalary,
      upiId: input.upiId.trim(),
      isActive: true,
      createdAt: now,
    };
    writeDemoDb({ ...db, staff: [...db.staff, created] });
    return created;
  }

  if (input.id) {
    const { data, error } = await supabase
      .from("clinic_staff")
      .update({
        name: cleanName,
        mobile_number: cleanMobile,
        role: input.role,
        pin: input.pin,
        monthly_salary: input.monthlySalary,
        upi_id: input.upiId.trim(),
      })
      .eq("id", input.id)
      .eq("clinic_id", input.clinicId)
      .select("*")
      .single<SupabaseStaffRow>();
    if (error || !data) throw new Error(error?.message || "अपडेट त्रुटि।");
    return mapStaffRow(data);
  }

  const { data, error } = await supabase
    .from("clinic_staff")
    .insert({
      clinic_id: input.clinicId,
      name: cleanName,
      mobile_number: cleanMobile,
      role: input.role,
      pin: input.pin,
      monthly_salary: input.monthlySalary,
      upi_id: input.upiId.trim(),
      is_active: true,
    })
    .select("*")
    .single<SupabaseStaffRow>();

  if (error || !data) {
    throw new Error(error?.message || "स्टाफ जोड़ने में समस्या आई।");
  }
  return mapStaffRow(data);
}

export async function updateStaffPin(
  staffId: string,
  newPin: string
): Promise<void> {
  if (!/^\d{4}$/.test(newPin)) {
    throw new Error("PIN ठीक 4 अंकों का होना चाहिए।");
  }
  const supabase = getSupabaseClient();
  if (!supabase || !isSupabaseConfigured()) {
    const db = readDemoDb();
    writeDemoDb({
      ...db,
      staff: db.staff.map((s) =>
        s.id === staffId ? { ...s, pin: newPin } : s
      ),
    });
    return;
  }

  const { error } = await supabase
    .from("clinic_staff")
    .update({ pin: newPin })
    .eq("id", staffId);
  if (error) throw new Error(error.message);
}

export async function toggleStaffActive(
  staffId: string,
  isActive: boolean
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase || !isSupabaseConfigured()) {
    const db = readDemoDb();
    writeDemoDb({
      ...db,
      staff: db.staff.map((s) =>
        s.id === staffId ? { ...s, isActive } : s
      ),
    });
    return;
  }

  const { error } = await supabase
    .from("clinic_staff")
    .update({ is_active: isActive })
    .eq("id", staffId);
  if (error) throw new Error(error.message);
}

export async function markStaffAttendance(input: {
  clinicId: string;
  staffId: string;
  date: string;
  status: AttendanceStatus;
  markedBy: AttendanceMarker;
}): Promise<void> {
  const now = Date.now();
  const checkInTime = input.status === "present" ? now : null;
  const supabase = getSupabaseClient();

  if (!supabase || !isSupabaseConfigured()) {
    const db = readDemoDb();
    const existingIdx = db.attendance.findIndex(
      (a) => a.staffId === input.staffId && a.date === input.date
    );
    const nextRow: StaffAttendance = {
      id:
        existingIdx >= 0
          ? db.attendance[existingIdx].id
          : `att_${now}_${Math.random().toString(36).slice(2, 6)}`,
      clinicId: input.clinicId,
      staffId: input.staffId,
      date: input.date,
      status: input.status,
      checkInTime,
      markedBy: input.markedBy,
    };
    const nextAttendance =
      existingIdx >= 0
        ? db.attendance.map((a, i) => (i === existingIdx ? nextRow : a))
        : [...db.attendance, nextRow];
    writeDemoDb({ ...db, attendance: nextAttendance });
    return;
  }

  const { error } = await supabase.from("staff_attendance").upsert(
    {
      clinic_id: input.clinicId,
      staff_id: input.staffId,
      date: input.date,
      status: input.status,
      check_in_time: checkInTime ? new Date(checkInTime).toISOString() : null,
      marked_by: input.markedBy,
    },
    { onConflict: "staff_id,date" }
  );
  if (error) throw new Error(error.message);
}

export async function markPayrollPaid(input: {
  clinicId: string;
  staffId: string;
  monthYear: string;
  presentDays: number;
  absentDays: number;
  netPayable: number;
  upiRef: string;
}): Promise<void> {
  const now = Date.now();
  const supabase = getSupabaseClient();

  if (!supabase || !isSupabaseConfigured()) {
    const db = readDemoDb();
    const existingIdx = db.payroll.findIndex(
      (p) => p.staffId === input.staffId && p.monthYear === input.monthYear
    );
    const nextRow: StaffPayroll = {
      id:
        existingIdx >= 0
          ? db.payroll[existingIdx].id
          : `pay_${now}_${Math.random().toString(36).slice(2, 6)}`,
      clinicId: input.clinicId,
      staffId: input.staffId,
      monthYear: input.monthYear,
      presentDays: input.presentDays,
      absentDays: input.absentDays,
      netPayable: input.netPayable,
      paidAmount: input.netPayable,
      paymentStatus: "paid",
      paidAt: now,
      upiRef: input.upiRef.trim() || `UPI-${String(now).slice(-6)}`,
    };
    const nextPayroll =
      existingIdx >= 0
        ? db.payroll.map((p, i) => (i === existingIdx ? nextRow : p))
        : [...db.payroll, nextRow];
    writeDemoDb({ ...db, payroll: nextPayroll });
    return;
  }

  const { error } = await supabase.from("staff_payroll").upsert(
    {
      clinic_id: input.clinicId,
      staff_id: input.staffId,
      month_year: input.monthYear,
      present_days: input.presentDays,
      absent_days: input.absentDays,
      net_payable: input.netPayable,
      paid_amount: input.netPayable,
      payment_status: "paid",
      paid_at: new Date(now).toISOString(),
      upi_ref: input.upiRef.trim() || `UPI-${String(now).slice(-6)}`,
    },
    { onConflict: "staff_id,month_year" }
  );
  if (error) throw new Error(error.message);
}
