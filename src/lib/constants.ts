export const DEFAULT_CLINIC_SLUG = "dr-kanaujia";

export const CLINIC_CONFIG = {
  clinicName: "Homeopathic Clinic",
  doctorName: "Dr. L. K. Kanaujia",
  doctorDegree: "B.H.M.S.",
  consultationMinutes: 15,
  holdDurationMinutes: 30,
  defaultAdminPin: "1234",
  defaultSuperAdminPin: "9999",
  defaultGpsRadiusMeters: 100,
} as const;

export const CONSULTATION_MINUTES = CLINIC_CONFIG.consultationMinutes;
export const HOLD_DURATION_MS = CLINIC_CONFIG.holdDurationMinutes * 60 * 1000;
export const DEFAULT_ADMIN_PIN = CLINIC_CONFIG.defaultAdminPin;
export const SUPER_ADMIN_PIN =
  process.env.NEXT_PUBLIC_SUPER_ADMIN_PIN || CLINIC_CONFIG.defaultSuperAdminPin;

export const LOCAL_STORAGE_KEYS = {
  ACTIVE_TOKENS_PREFIX: "clinic_os_active_tokens_",
  ADMIN_SESSION_PREFIX: "clinic_os_admin_session_",
  STAFF_SESSION_PREFIX: "clinic_os_staff_session_",
  SUPER_ADMIN_SESSION: "clinic_os_super_admin_session",
  DEMO_DB: "clinic_os_multi_demo_db_v1",
  CACHED_SNAPSHOT_PREFIX: "clinic_os_cached_clinic_",
} as const;

export const FOOTER_DISCLAIMER_TEXT =
  "नोट: नंबर आने के 30 मिनट के अंदर क्लिनिक पर उपस्थित न होने पर आपका टोकन ऑटोमैटिक कट (Delete) हो जाएगा।";

export const CLINIC_CLOSED_MESSAGE =
  "अभी क्लिनिक बंद है। क्लिनिक खुलने पर ही नया टोकन लगेगा।";

export const QR_SCAN_HEADING_TEXT =
  "घर बैठे क्लिनिक खुलने का समय और अपना नंबर (टोकन) देखने के लिए स्कैन करें";

export const SUBSCRIPTION_PLANS = [
  {
    id: "ClinicOS Solo",
    name: "ClinicOS Solo",
    mode: "solo" as const,
    priceLabel: "₹499 / माह",
    yearlyNote: "लगभग ₹5,000 / वर्ष वैल्यू",
    description: "सिंगल डॉक्टर क्लिनिक के लिए (Zero-Scroll Admin + Live Queue + QR)",
  },
  {
    id: "ClinicOS Pro",
    name: "ClinicOS Pro",
    mode: "full" as const,
    priceLabel: "₹1199 / माह",
    yearlyNote: "",
    description: "मल्टी-स्टाफ क्लिनिक: काउंटर, असिस्टेंट, GPS हाजिरी व UPI पेरोल",
  },
] as const;
