"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  ArrowRightCircle,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  MapPin,
  Navigation,
  Power,
  QrCode,
  Settings,
  Sparkles,
  Stethoscope,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { AdminSettingsModal } from "@/components/admin/AdminSettingsModal";
import { ClinicQrModal } from "@/components/admin/ClinicQrModal";
import { RestartDayCard } from "@/components/admin/RestartDayCard";
import {
  completeAndNextClinic,
  markPayrollPaid,
  markStaffAttendance,
  resetDayClinic,
  toggleStaffActive,
  updateClinicAdminPin,
  updateClinicGps,
  updateClinicOpenStatus,
  updateClinicProfile,
  updateClinicSubscription,
  upsertClinicStaff,
} from "@/lib/clinic-service";
import { CONSULTATION_MINUTES, SUBSCRIPTION_PLANS } from "@/lib/constants";
import { requestCurrentPosition } from "@/lib/gps";
import { downloadSalarySlipPdf } from "@/lib/payroll-pdf";
import {
  CalculatedStaffPayroll,
  calculateStaffMonthlyPayroll,
  DerivedQueueState,
} from "@/lib/queue-math";
import {
  formatCurrencyINR,
  formatTokenNumber,
  getCurrentMonthKey,
  getTodayDateKey,
} from "@/lib/time";
import {
  ClinicOpenStatus,
  ClinicProfileInput,
  ClinicRecord,
  ClinicStaff,
  StaffAttendance,
  StaffPayroll,
  StaffRole,
} from "@/lib/types";

interface FullDoctorDashboardProps {
  clinic: ClinicRecord;
  staff: ClinicStaff[];
  attendance: StaffAttendance[];
  payroll: StaffPayroll[];
  mode: "supabase" | "local-demo";
  derived: DerivedQueueState;
  onLogout: () => void;
}

type FullTab = "cabin" | "staff" | "payroll" | "subscription" | "settings";

export function FullDoctorDashboard({
  clinic,
  staff,
  attendance,
  payroll,
  mode,
  derived,
  onLogout,
}: FullDoctorDashboardProps) {
  const [activeTab, setActiveTab] = useState<FullTab>("cabin");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const actionLockRef = useRef(false);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [showQrModal, setShowQrModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [delayNote, setDelayNote] = useState(clinic.statusNote);
  const [failedDoctorUrl, setFailedDoctorUrl] = useState("");

  // Staff Add Form
  const [staffName, setStaffName] = useState("");
  const [staffMobile, setStaffMobile] = useState("");
  const [staffRole, setStaffRole] = useState<StaffRole>("counter");
  const [staffPin, setStaffPin] = useState("1111");
  const [staffSalary, setStaffSalary] = useState("10000");
  const [staffUpi, setStaffUpi] = useState("");

  // Payroll Month & UPI Modal
  const [monthYear, setMonthYear] = useState(() => getCurrentMonthKey());
  const [selectedPayroll, setSelectedPayroll] =
    useState<CalculatedStaffPayroll | null>(null);
  const [upiQrState, setUpiQrState] = useState<{
    key: string;
    url: string;
  }>({ key: "", url: "" });
  const [upiRefInput, setUpiRefInput] = useState("");

  const todayKey = getTodayDateKey();
  const { inCabinToken, waitingTokens } = derived;
  const showDoctorPhoto =
    Boolean(clinic.doctorPhotoUrl) && clinic.doctorPhotoUrl !== failedDoctorUrl;

  useEffect(() => {
    document.title = `${clinic.doctorName} | Clinic OS — ${clinic.clinicName}`;
  }, [clinic.doctorName, clinic.clinicName]);

  const currentUpiKey =
    selectedPayroll && selectedPayroll.staff.upiId
      ? `${selectedPayroll.staff.id}_${selectedPayroll.netPayable}_${selectedPayroll.monthYear}`
      : "";
  const upiQrDataUrl =
    currentUpiKey && upiQrState.key === currentUpiKey ? upiQrState.url : "";

  useEffect(() => {
    if (!selectedPayroll || !selectedPayroll.staff.upiId || !currentUpiKey) {
      return;
    }
    let cancelled = false;
    const upiUri = `upi://pay?pa=${encodeURIComponent(
      selectedPayroll.staff.upiId
    )}&pn=${encodeURIComponent(selectedPayroll.staff.name)}&am=${
      selectedPayroll.netPayable
    }&cu=INR&tn=${encodeURIComponent(`Salary ${selectedPayroll.monthYear}`)}`;

    QRCode.toDataURL(upiUri, { width: 320, margin: 1 })
      .then((url) => {
        if (!cancelled) setUpiQrState({ key: currentUpiKey, url });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedPayroll, currentUpiKey]);

  const notify = (type: "success" | "error", text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 3200);
  };

  const runAction = async (
    key: string,
    fn: () => Promise<void>,
    successMsg: string
  ) => {
    if (actionLockRef.current) return;
    actionLockRef.current = true;
    setBusyAction(key);
    try {
      await fn();
      notify("success", successMsg);
    } catch (err) {
      notify("error", (err as Error).message || "कुछ त्रुटि हुई।");
    } finally {
      actionLockRef.current = false;
      setBusyAction(null);
    }
  };

  const activeStaff = useMemo(
    () => staff.filter((s) => s.isActive),
    [staff]
  );

  const todayPresentCount = useMemo(() => {
    return activeStaff.filter((s) =>
      attendance.some(
        (a) => a.staffId === s.id && a.date === todayKey && a.status === "present"
      )
    ).length;
  }, [activeStaff, attendance, todayKey]);

  const payrollRows = useMemo(
    () =>
      staff.map((member) =>
        calculateStaffMonthlyPayroll({
          staff: member,
          attendance,
          payrollRecords: payroll,
          monthYear,
        })
      ),
    [staff, attendance, payroll, monthYear]
  );

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAction(
      "add_staff",
      async () => {
        await upsertClinicStaff({
          clinicId: clinic.id,
          name: staffName,
          mobileNumber: staffMobile,
          role: staffRole,
          pin: staffPin,
          monthlySalary: Number(staffSalary) || 0,
          upiId: staffUpi,
        });
        setStaffName("");
        setStaffMobile("");
        setStaffPin("1111");
        setStaffUpi("");
      },
      "स्टाफ जोड़ा गया — उनका लॉगिन एक्सेस तुरंत सक्रिय हो गया!"
    );
  };

  const handleSetGpsLock = async () => {
    await runAction(
      "gps_lock",
      async () => {
        const coords = await requestCurrentPosition();
        await updateClinicGps(clinic.id, coords.lat, coords.lng, 100);
      },
      "क्लिनिक GPS लोकेशन लॉक हो गई (100m दायरा)!"
    );
  };

  const handleSetStatus = async (status: ClinicOpenStatus, note: string) => {
    await runAction(
      "status",
      () => updateClinicOpenStatus(clinic.id, status, note),
      status === "open"
        ? "क्लिनिक खुल गया है।"
        : status === "delayed"
          ? "देरी की सूचना अपडेट हो गई।"
          : "क्लिनिक बंद कर दिया गया है।"
    );
    setShowStatusModal(false);
  };

  const handleConfirmPaid = async () => {
    if (!selectedPayroll) return;
    await runAction(
      "pay_salary",
      async () => {
        await markPayrollPaid({
          clinicId: clinic.id,
          staffId: selectedPayroll.staff.id,
          monthYear: selectedPayroll.monthYear,
          presentDays: selectedPayroll.presentDays,
          absentDays: selectedPayroll.absentDays,
          netPayable: selectedPayroll.netPayable,
          upiRef: upiRefInput,
        });
        setSelectedPayroll(null);
        setUpiRefInput("");
      },
      `${selectedPayroll.staff.name} की सैलरी Paid मार्क हो गई!`
    );
  };

  return (
    <div className="flex min-h-dvh flex-col md:h-dvh md:overflow-hidden">
      {/* Header */}
      <header className="shrink-0 border-b border-teal-950/20 bg-gradient-to-r from-[#0C3531] via-[#0F3F3A] to-[#114842] text-white shadow-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-emerald-400/20 text-emerald-300 ring-1 ring-emerald-300/40">
              {showDoctorPhoto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={clinic.doctorPhotoUrl}
                  alt={clinic.doctorName}
                  onError={() => setFailedDoctorUrl(clinic.doctorPhotoUrl)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <Stethoscope className="h-4 w-4" />
              )}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-sm font-extrabold sm:text-base">
                  {clinic.doctorName}
                </h1>
                <span className="hidden rounded-full bg-emerald-400/20 px-2 py-0.5 text-[10px] font-extrabold text-emerald-200 sm:inline-flex">
                  Full Clinic OS
                </span>
              </div>
              <p className="truncate text-[11px] font-medium text-emerald-100/75">
                {clinic.clinicName} •{" "}
                {mode === "local-demo" ? "Demo Mode" : "Supabase Live"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              title="क्लिनिक QR कोड"
              className="tactile-surface rounded-xl border border-white/15 bg-white/10 p-2 text-emerald-200 hover:bg-white/20"
            >
              <QrCode className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onLogout}
              title="लॉगआउट"
              className="tactile-surface rounded-xl border border-white/15 bg-white/10 p-2 text-rose-200 hover:bg-rose-500/25"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-3 overflow-y-auto p-3 sm:p-4 md:min-h-0">
        {toast && (
          <div
            className={`animate-soft-enter shrink-0 rounded-xl border px-3 py-2 text-xs font-bold backdrop-blur-md ${
              toast.type === "success"
                ? "border-emerald-300 bg-emerald-50/90 text-emerald-950"
                : "border-rose-300 bg-rose-50/90 text-rose-900"
            }`}
          >
            {toast.text}
          </div>
        )}

        {/* TAB 0: ZERO-CLUTTER MAIN CABIN VIEW (Only 2 Large Buttons) */}
        {activeTab === "cabin" && (
          <div className="flex flex-1 flex-col justify-center gap-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="glass-card-strong tactile-surface rounded-3xl p-5 text-center">
                <p className="text-xs font-bold text-teal-900/70">
                  अभी केबिन में (Current Token)
                </p>
                {inCabinToken ? (
                  <>
                    <p className="mt-2 font-mono text-3xl font-extrabold text-teal-800 sm:text-4xl">
                      {formatTokenNumber(inCabinToken.tokenNumber)} —{" "}
                      <span className="font-sans text-xl sm:text-2xl">
                        {inCabinToken.patientName}
                      </span>
                    </p>
                    <p className="mt-1 font-mono text-xs font-semibold text-slate-500">
                      मो: {inCabinToken.mobileNumber}
                    </p>
                  </>
                ) : (
                  <p className="mt-3 text-2xl font-extrabold text-slate-800 sm:text-3xl">
                    खाली है
                  </p>
                )}
              </div>

              <div className="glass-card-strong tactile-surface rounded-3xl p-5 text-center">
                <p className="text-xs font-bold text-teal-900/70">
                  कुल वेटिंग (Total Waiting)
                </p>
                <p className="mt-2 font-mono text-4xl font-extrabold text-slate-900 sm:text-5xl">
                  {waitingTokens.length}{" "}
                  <span className="font-sans text-lg font-bold text-slate-500">
                    मरीज़
                  </span>
                </p>
                <p className="mt-1 text-xs font-semibold text-slate-500">
                  {waitingTokens.length > 0
                    ? `अगला: ${formatTokenNumber(waitingTokens[0].tokenNumber)} (${waitingTokens[0].patientName}) • ~${waitingTokens.length * CONSULTATION_MINUTES}m`
                    : "कोई मरीज़ प्रतीक्षा में नहीं"}
                </p>
              </div>
            </div>

            {/* Only 2 Large Fast-Tap Buttons */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={
                  busyAction !== null ||
                  (!inCabinToken && waitingTokens.length === 0)
                }
                onClick={() =>
                  runAction(
                    "call_next",
                    () => completeAndNextClinic(clinic.id),
                    waitingTokens.length > 0
                      ? `टोकन ${formatTokenNumber(waitingTokens[0].tokenNumber)} को केबिन में बुलाया गया!`
                      : "वर्तमान मरीज़ की जांच पूरी हुई।"
                  )
                }
                className="tactile-surface flex items-center justify-between gap-4 rounded-3xl bg-gradient-to-r from-teal-800 to-emerald-700 px-6 py-6 text-left text-white shadow-lg hover:from-teal-900 hover:to-emerald-800 disabled:cursor-not-allowed disabled:from-slate-300 disabled:to-slate-300 disabled:text-slate-600"
              >
                <div>
                  <span className="block text-xl font-extrabold sm:text-2xl">
                    अगला बुलाएँ (Call Next)
                  </span>
                  <span className="mt-1 block text-xs font-semibold opacity-90">
                    {waitingTokens.length > 0
                      ? `अगला: ${formatTokenNumber(waitingTokens[0].tokenNumber)} (${waitingTokens[0].patientName})`
                      : "काउंटर स्क्रीन पर तुरंत अलर्ट दिखेगा"}
                  </span>
                </div>
                <ArrowRightCircle className="h-9 w-9 shrink-0" />
              </button>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => {
                  setDelayNote(clinic.statusNote);
                  setShowStatusModal(true);
                }}
                className={`tactile-surface glass-card-strong flex items-center justify-between gap-4 rounded-3xl border-2 px-6 py-6 text-left ${
                  clinic.isOpenStatus === "open"
                    ? "border-emerald-400/80 text-slate-900"
                    : clinic.isOpenStatus === "delayed"
                      ? "border-amber-400 bg-amber-50/90 text-amber-950"
                      : "border-rose-400 bg-rose-50/90 text-rose-950"
                }`}
              >
                <div className="min-w-0">
                  <span className="block text-xl font-extrabold sm:text-2xl">
                    क्लिनिक स्टेटस
                  </span>
                  <span className="mt-1 block truncate text-xs font-bold opacity-85">
                    {clinic.isOpenStatus === "open"
                      ? "खुला है (Open) • ब्रेक / बंद करने के लिए दबाएं"
                      : clinic.isOpenStatus === "delayed"
                        ? `देरी से: ${clinic.statusNote || "नोट सेट"}`
                        : "बंद है (Closed) • खोलने के लिए दबाएं"}
                  </span>
                </div>
                <Power
                  className={`h-9 w-9 shrink-0 ${
                    clinic.isOpenStatus === "open"
                      ? "text-emerald-700"
                      : clinic.isOpenStatus === "delayed"
                        ? "text-amber-600"
                        : "text-rose-600"
                  }`}
                />
              </button>
            </div>

            {/* Quick Restart Day Card */}
            <RestartDayCard
              nextTokenNumber={clinic.nextTokenNumber}
              busy={busyAction !== null}
              onConfirmReset={() =>
                runAction(
                  "reset",
                  () => resetDayClinic(clinic.id),
                  "नया दिन शुरू! कतार साफ़ हो गई है और टोकन #01 से शुरू होगा।"
                )
              }
            />
          </div>
        )}

        {/* TAB 1: STAFF ADD & AUTO-PROVISION */}
        {activeTab === "staff" && (
          <div className="grid flex-1 grid-cols-1 gap-3 md:min-h-0 md:grid-cols-12">
            <form
              onSubmit={handleAddStaff}
              className="glass-card-strong space-y-2.5 rounded-2xl p-4 md:col-span-5"
            >
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                  <UserPlus className="h-4 w-4 text-teal-700" />
                  <span>नया स्टाफ जोड़ें</span>
                </h2>
                <Link
                  href={`/${clinic.slug}/staff`}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-800 underline"
                >
                  <span>Staff Login</span>
                  <ExternalLink className="h-3 w-3" />
                </Link>
              </div>

              <input
                type="text"
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                placeholder="स्टाफ का पूरा नाम"
                required
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={staffMobile}
                  onChange={(e) =>
                    setStaffMobile(e.target.value.replace(/\D/g, "").slice(0, 10))
                  }
                  placeholder="10-अंक मोबाइल"
                  required
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-semibold"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={staffPin}
                  onChange={(e) =>
                    setStaffPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                  }
                  placeholder="4-अंक PIN"
                  required
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={staffRole}
                  onChange={(e) => setStaffRole(e.target.value as StaffRole)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold"
                >
                  <option value="counter">Counter / Reception</option>
                  <option value="assistant">Assistant / Helper</option>
                </select>
                <input
                  type="number"
                  min={0}
                  value={staffSalary}
                  onChange={(e) => setStaffSalary(e.target.value)}
                  placeholder="मासिक वेतन ₹"
                  required
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-bold"
                />
              </div>

              <input
                type="text"
                value={staffUpi}
                onChange={(e) => setStaffUpi(e.target.value)}
                placeholder="UPI ID (जैसे: rahul@upi)"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-semibold"
              />

              <button
                type="submit"
                disabled={busyAction !== null}
                className="tactile-surface w-full rounded-xl bg-gradient-to-r from-teal-800 to-emerald-700 py-2.5 text-xs font-extrabold text-white"
              >
                स्टाफ सेव करें (Auto-Provision Login)
              </button>
            </form>

            <div className="glass-card flex flex-col overflow-hidden rounded-2xl md:col-span-7 md:min-h-0">
              <div className="border-b border-teal-900/10 bg-white/60 px-4 py-2.5">
                <h3 className="text-xs font-extrabold text-slate-900">
                  पंजीकृत स्टाफ ({staff.length}) • लॉगिन: /{clinic.slug}/staff
                </h3>
              </div>
              <div className="flex-1 overflow-y-auto divide-y divide-teal-900/10">
                {staff.length === 0 ? (
                  <p className="p-6 text-center text-xs text-slate-400">
                    अभी कोई स्टाफ नहीं जुड़ा है। बाईं ओर से जोड़ें।
                  </p>
                ) : (
                  staff.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 px-4 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-slate-900">
                          {m.name}{" "}
                          <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[10px] text-teal-800">
                            {m.role === "counter" ? "Counter" : "Assistant"}
                          </span>
                        </p>
                        <p className="font-mono text-[11px] text-slate-500">
                          {m.mobileNumber} • PIN: {m.pin} •{" "}
                          {formatCurrencyINR(m.monthlySalary)}
                          {m.upiId ? ` • ${m.upiId}` : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            `toggle_${m.id}`,
                            () => toggleStaffActive(m.id, !m.isActive),
                            m.isActive ? "स्टाफ निष्क्रिय किया गया" : "स्टाफ सक्रिय किया गया"
                          )
                        }
                        className={`tactile-surface rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                          m.isActive
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {m.isActive ? "Active" : "Paused"}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: ATTENDANCE & AUTO-SALARY UPI PAYROLL */}
        {activeTab === "payroll" && (
          <div className="glass-card flex flex-1 flex-col overflow-hidden rounded-2xl md:min-h-0">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-teal-900/10 bg-white/60 px-4 py-2.5">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-teal-700" />
                <span className="text-xs font-extrabold text-slate-900">
                  आज उपस्थित स्टाफ: {todayPresentCount} / {activeStaff.length}
                </span>
              </div>
              <input
                type="month"
                value={monthYear}
                onChange={(e) => setMonthYear(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs font-bold"
              />
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-teal-900/10">
              {payrollRows.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-400">
                  पहले स्टाफ जोड़ें।
                </p>
              ) : (
                payrollRows.map((row) => {
                  const todayAtt = attendance.find(
                    (a) => a.staffId === row.staff.id && a.date === todayKey
                  );
                  const isPaid = row.record?.paymentStatus === "paid";
                  return (
                    <div
                      key={row.staff.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-slate-900">
                          {row.staff.name}{" "}
                          <span className="text-[10px] font-bold text-teal-700">
                            ({row.staff.role})
                          </span>
                        </p>
                        <p className="text-[11px] font-semibold text-slate-600">
                          Present: {row.presentDays}d • Absent: {row.absentDays}d •
                          Net:{" "}
                          <span className="font-mono font-extrabold text-slate-900">
                            {formatCurrencyINR(row.netPayable)}
                          </span>
                          {todayAtt && (
                            <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px]">
                              आज: {todayAtt.status} ({todayAtt.markedBy})
                            </span>
                          )}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            runAction(
                              `att_p_${row.staff.id}`,
                              () =>
                                markStaffAttendance({
                                  clinicId: clinic.id,
                                  staffId: row.staff.id,
                                  date: todayKey,
                                  status: "present",
                                  markedBy: "doctor_manual",
                                }),
                              `${row.staff.name} Present मार्क हुए।`
                            )
                          }
                          className={`tactile-surface rounded-lg px-2 py-1 text-[11px] font-extrabold ${
                            todayAtt?.status === "present"
                              ? "bg-emerald-600 text-white"
                              : "border border-emerald-200 bg-emerald-50 text-emerald-800"
                          }`}
                        >
                          Present
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            runAction(
                              `att_a_${row.staff.id}`,
                              () =>
                                markStaffAttendance({
                                  clinicId: clinic.id,
                                  staffId: row.staff.id,
                                  date: todayKey,
                                  status: "absent",
                                  markedBy: "doctor_manual",
                                }),
                              `${row.staff.name} Absent मार्क हुए।`
                            )
                          }
                          className={`tactile-surface rounded-lg px-2 py-1 text-[11px] font-extrabold ${
                            todayAtt?.status === "absent"
                              ? "bg-rose-600 text-white"
                              : "border border-rose-200 bg-rose-50 text-rose-800"
                          }`}
                        >
                          Absent
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPayroll(row);
                            setUpiRefInput(row.record?.upiRef ?? "");
                          }}
                          className={`tactile-surface inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold ${
                            isPaid
                              ? "bg-emerald-100 text-emerald-900"
                              : "bg-slate-900 text-white"
                          }`}
                        >
                          <IndianRupee className="h-3 w-3" />
                          <span>{isPaid ? "Paid / Slip" : "Pay UPI / Slip"}</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* TAB 3: EXCLUSIVE FULL CLINIC OS PRO SUBSCRIPTION */}
        {activeTab === "subscription" && (
          <div className="flex flex-1 items-center justify-center">
            {SUBSCRIPTION_PLANS.filter((p) => p.mode === "full").map((plan) => (
              <div
                key={plan.id}
                className="glass-card-strong w-full max-w-md rounded-3xl p-6 ring-2 ring-teal-700"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-teal-800">
                    <Sparkles className="h-4 w-4" />
                    {plan.name}
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 text-[11px] font-extrabold uppercase ${
                      clinic.subscriptionStatus === "active"
                        ? "bg-emerald-100 text-emerald-900"
                        : clinic.subscriptionStatus === "trial"
                          ? "bg-amber-100 text-amber-900"
                          : "bg-rose-100 text-rose-900"
                    }`}
                  >
                    {clinic.subscriptionStatus}
                  </span>
                </div>
                <p className="mt-3 font-mono text-3xl font-extrabold text-slate-900">
                  {plan.priceLabel}
                </p>
                <p className="mt-2 text-xs font-medium leading-relaxed text-slate-600">
                  {plan.description}
                </p>

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    runAction(
                      `plan_${plan.id}`,
                      () =>
                        updateClinicSubscription(clinic.id, "active", plan.id),
                      `${plan.name} प्लान सक्रिय हो गया!`
                    )
                  }
                  className="tactile-surface mt-5 w-full rounded-2xl bg-gradient-to-r from-teal-800 to-emerald-700 py-3 text-sm font-extrabold text-white shadow-md hover:from-teal-900 hover:to-emerald-800"
                >
                  {clinic.subscriptionStatus === "active"
                    ? "सक्रिय Pro प्लान रिन्यू करें (Renew)"
                    : "Pro प्लान सक्रिय करें (Activate)"}
                </button>
              </div>
            ))}
          </div>
        )}

        {/* TAB 4: CLINIC SETTINGS & GPS LOCK */}
        {activeTab === "settings" && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="glass-card-strong flex flex-col justify-between gap-3 rounded-3xl p-5">
              <div>
                <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                  <MapPin className="h-4 w-4 text-teal-700" />
                  <span>GPS Geo-Fence Attendance Lock</span>
                </h2>
                <p className="mt-1 text-xs font-medium text-slate-600">
                  स्टाफ केवल क्लिनिक के {clinic.gpsRadiusMeters}m दायरे में ही GPS हाजिरी लगा पाएगा।
                </p>
                <div className="mt-3 rounded-2xl border border-slate-200 bg-white/80 p-3 font-mono text-xs text-slate-700">
                  {clinic.gpsLat !== null && clinic.gpsLng !== null
                    ? `Locked: ${clinic.gpsLat.toFixed(5)}, ${clinic.gpsLng.toFixed(5)}`
                    : "अभी कोई GPS लोकेशन लॉक नहीं है।"}
                </div>
              </div>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleSetGpsLock}
                className="tactile-surface inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-teal-800 to-emerald-700 py-3 text-xs font-extrabold text-white shadow-md"
              >
                <Navigation className="h-4 w-4" />
                <span>Set Clinic GPS Location</span>
              </button>
            </div>

            <div className="glass-card-strong flex flex-col justify-between gap-3 rounded-3xl p-5">
              <div>
                <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                  <Settings className="h-4 w-4 text-teal-700" />
                  <span>ब्रांडिंग, फोटो, PIN व डे-रीसेट</span>
                </h2>
                <p className="mt-1 text-xs font-medium text-slate-600">
                  क्लिनिक नाम, डॉक्टर फोटो, क्लिनिक फोटो, पता, इमरजेंसी नंबर और डे-रीसेट यहाँ से बदलें।
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSettingsModal(true)}
                className="tactile-surface w-full rounded-2xl bg-slate-900 py-3 text-xs font-extrabold text-white"
              >
                कस्टमाइज़ेशन सेटिंग्स खोलें
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Bottom 5 Management Tabs Navigation */}
      <nav
        aria-label="मैनेजमेंट नेविगेशन"
        className="glass-header shrink-0 border-t border-teal-900/15"
      >
        <div className="mx-auto grid max-w-5xl grid-cols-5 gap-1 px-1.5 py-2 sm:px-4">
          <button
            type="button"
            onClick={() => setActiveTab("cabin")}
            className={`tactile-surface flex flex-col items-center justify-center gap-1 rounded-2xl py-2 text-[10px] font-extrabold transition sm:text-[11px] ${
              activeTab === "cabin"
                ? "bg-teal-800 text-white shadow-sm"
                : "text-slate-700 hover:bg-white/80"
            }`}
          >
            <LayoutDashboard className="h-4 w-4" />
            <span className="truncate">केबिन</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("staff")}
            className={`tactile-surface flex flex-col items-center justify-center gap-1 rounded-2xl py-2 text-[10px] font-extrabold transition sm:text-[11px] ${
              activeTab === "staff"
                ? "bg-teal-800 text-white shadow-sm"
                : "text-slate-700 hover:bg-white/80"
            }`}
          >
            <Users className="h-4 w-4" />
            <span className="truncate">स्टाफ जोड़ें</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("payroll")}
            className={`tactile-surface flex flex-col items-center justify-center gap-1 rounded-2xl py-2 text-[10px] font-extrabold transition sm:text-[11px] ${
              activeTab === "payroll"
                ? "bg-teal-800 text-white shadow-sm"
                : "text-slate-700 hover:bg-white/80"
            }`}
          >
            <IndianRupee className="h-4 w-4" />
            <span className="truncate">हाजिरी / सैलरी</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("subscription")}
            className={`tactile-surface flex flex-col items-center justify-center gap-1 rounded-2xl py-2 text-[10px] font-extrabold transition sm:text-[11px] ${
              activeTab === "subscription"
                ? "bg-teal-800 text-white shadow-sm"
                : "text-slate-700 hover:bg-white/80"
            }`}
          >
            <CreditCard className="h-4 w-4" />
            <span className="truncate">सब्सक्रिप्शन</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("settings")}
            className={`tactile-surface flex flex-col items-center justify-center gap-1 rounded-2xl py-2 text-[10px] font-extrabold transition sm:text-[11px] ${
              activeTab === "settings"
                ? "bg-teal-800 text-white shadow-sm"
                : "text-slate-700 hover:bg-white/80"
            }`}
          >
            <Settings className="h-4 w-4" />
            <span className="truncate">सेटिंग्स / GPS</span>
          </button>
        </div>
      </nav>

      {/* UPI Payment & Salary Slip Modal */}
      {selectedPayroll && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-card-strong animate-modal-pop w-full max-w-sm rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-teal-900/10 pb-2.5">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  {selectedPayroll.staff.name} — सैलरी पेमेंट
                </h3>
                <p className="text-[11px] font-medium text-slate-500">
                  {selectedPayroll.monthYear} • Net:{" "}
                  {formatCurrencyINR(selectedPayroll.netPayable)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPayroll(null)}
                className="tactile-surface rounded-xl p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {selectedPayroll.staff.upiId ? (
              <div className="flex flex-col items-center rounded-2xl border border-teal-200 bg-white/85 p-3 text-center">
                {upiQrDataUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={upiQrDataUrl}
                    alt="UPI QR"
                    className="h-36 w-36 rounded-xl"
                  />
                )}
                <p className="mt-1.5 font-mono text-xs font-bold text-slate-800">
                  UPI: {selectedPayroll.staff.upiId}
                </p>
              </div>
            ) : (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs font-bold text-amber-900">
                इस स्टाफ का UPI ID सेव नहीं है।
              </p>
            )}

            <input
              type="text"
              value={upiRefInput}
              onChange={(e) => setUpiRefInput(e.target.value)}
              placeholder="UPI Transaction Ref (Optional)"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-semibold"
            />

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleConfirmPaid}
                className="tactile-surface inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-700 py-2.5 text-xs font-extrabold text-white"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Mark Paid</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  downloadSalarySlipPdf({
                    clinic,
                    staff: selectedPayroll.staff,
                    monthYear: selectedPayroll.monthYear,
                    presentDays: selectedPayroll.presentDays,
                    absentDays: selectedPayroll.absentDays,
                    netPayable: selectedPayroll.netPayable,
                    payrollRecord: selectedPayroll.record,
                  })
                }
                className="tactile-surface inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 py-2.5 text-xs font-extrabold text-white"
              >
                <Download className="h-3.5 w-3.5" />
                <span>PDF Slip</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3-State Clinic Status Modal */}
      {showStatusModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-card-strong animate-modal-pop w-full max-w-sm rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-teal-900/10 pb-2.5">
              <h2 className="text-base font-extrabold text-slate-900">
                क्लिनिक स्टेटस चुनें
              </h2>
              <button
                type="button"
                onClick={() => setShowStatusModal(false)}
                className="tactile-surface rounded-xl p-1 text-slate-500"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleSetStatus("open", "")}
              className="tactile-surface flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 py-3 text-sm font-extrabold text-white"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>क्लिनिक खुला है (Open)</span>
            </button>

            <div className="rounded-2xl border border-amber-300 bg-amber-50/85 p-3 space-y-2">
              <label className="flex items-center gap-1 text-xs font-extrabold text-amber-950">
                <Clock className="h-3.5 w-3.5" />
                <span>देरी से खुलेगा (Delayed) — समय / सूचना:</span>
              </label>
              <input
                type="text"
                value={delayNote}
                onChange={(e) => setDelayNote(e.target.value)}
                placeholder="जैसे: आज शनिवार है, डॉक्टर साहब 12:30 बजे बैठेंगे"
                className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
              />
              <button
                type="button"
                onClick={() => handleSetStatus("delayed", delayNote)}
                className="tactile-surface w-full rounded-xl bg-amber-600 py-2.5 text-xs font-extrabold text-white"
              >
                देरी से खुलेगा सेट करें
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleSetStatus("closed", "")}
              className="tactile-surface w-full rounded-2xl bg-rose-700 py-3 text-sm font-extrabold text-white"
            >
              क्लिनिक बंद है (Closed)
            </button>
          </div>
        </div>
      )}

      <ClinicQrModal
        open={showQrModal}
        slug={clinic.slug}
        clinicName={clinic.clinicName}
        doctorName={clinic.doctorName}
        onClose={() => setShowQrModal(false)}
      />

      {showSettingsModal && (
        <AdminSettingsModal
          open={showSettingsModal}
          clinic={clinic}
          busy={busyAction !== null}
          onClose={() => setShowSettingsModal(false)}
          onSaveProfile={(profile: ClinicProfileInput) =>
            runAction(
              "profile",
              () => updateClinicProfile(clinic.id, profile),
              "क्लिनिक विवरण सेव हो गया।"
            )
          }
          onResetDay={() =>
            runAction(
              "reset",
              () => resetDayClinic(clinic.id),
              "नया दिन शुरू! कतार रीसेट हो गई।"
            )
          }
          onSavePin={(pin) =>
            runAction(
              "pin",
              () => updateClinicAdminPin(clinic.id, pin),
              "PIN बदल दिया गया।"
            )
          }
        />
      )}
    </div>
  );
}
