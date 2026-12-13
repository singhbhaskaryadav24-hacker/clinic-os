"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Clock,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Power,
  QrCode,
  RotateCcw,
  Settings,
  Sparkles,
  Stethoscope,
  Trash2,
  UserX,
  X,
} from "lucide-react";
import { LiveCountdown } from "@/components/LiveCountdown";
import { AdminSettingsModal } from "@/components/admin/AdminSettingsModal";
import { ClinicQrModal } from "@/components/admin/ClinicQrModal";
import { RestartDayCard } from "@/components/admin/RestartDayCard";
import {
  completeAndNextClinic,
  deleteClinicToken,
  putCurrentOnHoldClinic,
  resetDayClinic,
  restoreHoldTokenClinic,
  updateClinicAdminPin,
  updateClinicOpenStatus,
  updateClinicProfile,
  updateClinicSubscription,
} from "@/lib/clinic-service";
import { CONSULTATION_MINUTES, SUBSCRIPTION_PLANS } from "@/lib/constants";
import { DerivedQueueState, getHoldExpiresAt } from "@/lib/queue-math";
import {
  formatClockTime,
  formatTokenNumber,
  formatWaitDuration,
} from "@/lib/time";
import {
  ClinicOpenStatus,
  ClinicProfileInput,
  ClinicRecord,
} from "@/lib/types";

interface SoloAdminDashboardProps {
  clinic: ClinicRecord;
  mode: "supabase" | "local-demo";
  derived: DerivedQueueState;
  nowMs: number;
  onLogout: () => void;
}

type SoloTab = "panel" | "subscription";

export function SoloAdminDashboard({
  clinic,
  mode,
  derived,
  nowMs,
  onLogout,
}: SoloAdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<SoloTab>("panel");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const actionLockRef = useRef(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [showQrModal, setShowQrModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [delayNoteInput, setDelayNoteInput] = useState(clinic.statusNote);
  const [activeListTab, setActiveListTab] = useState<"hold" | "waiting">(
    "hold"
  );
  const [failedDoctorUrl, setFailedDoctorUrl] = useState("");

  const {
    inCabinToken,
    waitingTokens,
    holdTokens,
    estimatedWaitMinutes,
    estimatedFreeTimestamp,
  } = derived;

  const soloPlan = SUBSCRIPTION_PLANS.find((p) => p.mode === "solo")!;

  const showDoctorPhoto =
    Boolean(clinic.doctorPhotoUrl) && clinic.doctorPhotoUrl !== failedDoctorUrl;

  useEffect(() => {
    document.title = `${clinic.doctorName} | Solo Admin — ${clinic.clinicName}`;
  }, [clinic.doctorName, clinic.clinicName]);

  const notify = (type: "success" | "error", text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => {
      setFeedback((curr) => (curr?.text === text ? null : curr));
    }, 3000);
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

  const handleSetStatus = async (
    nextStatus: ClinicOpenStatus,
    note: string
  ) => {
    await runAction(
      "status",
      () => updateClinicOpenStatus(clinic.id, nextStatus, note),
      nextStatus === "open"
        ? "क्लिनिक खुल गया है।"
        : nextStatus === "delayed"
          ? "देरी की सूचना अपडेट हो गई।"
          : "क्लिनिक बंद कर दिया गया है।"
    );
    setShowStatusModal(false);
  };

  return (
    <div className="flex min-h-dvh flex-col md:h-dvh md:overflow-hidden">
      {/* Header */}
      <header className="shrink-0 border-b border-teal-950/20 bg-gradient-to-r from-[#0C3531] via-[#0F3F3A] to-[#114842] text-white shadow-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-2 sm:px-5">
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
                <span
                  className={`hidden items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold sm:inline-flex ${
                    clinic.isOpenStatus === "open"
                      ? "animate-open-glow bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-300/40"
                      : clinic.isOpenStatus === "delayed"
                        ? "bg-amber-400/20 text-amber-200 ring-1 ring-amber-300/40"
                        : "animate-closed-glow bg-rose-500/25 text-rose-200 ring-1 ring-rose-300/40"
                  }`}
                >
                  {clinic.isOpenStatus === "open"
                    ? "खुला है"
                    : clinic.isOpenStatus === "delayed"
                      ? "देरी से"
                      : "बंद है"}
                </span>
              </div>
              <p className="truncate text-[11px] font-medium text-emerald-100/75">
                {clinic.clinicName} • Solo Mode
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              title="क्लिनिक QR कोड"
              aria-label="क्लिनिक QR कोड"
              className="tactile-surface inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-2.5 py-2 text-xs font-bold text-emerald-200 hover:bg-white/20"
            >
              <QrCode className="h-4 w-4" />
              <span className="hidden sm:inline">QR</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSettingsModal(true)}
              title="क्लिनिक सेटिंग्स"
              aria-label="क्लिनिक सेटिंग्स"
              className="tactile-surface inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/10 p-2 text-white hover:bg-white/20"
            >
              <Settings className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onLogout}
              title="लॉगआउट"
              aria-label="लॉगआउट"
              className="tactile-surface inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/10 p-2 text-rose-200 hover:bg-rose-500/25"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-2.5 p-3 sm:p-3.5 md:min-h-0">
        {(feedback || mode === "local-demo") && (
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
            {feedback && (
              <div
                className={`animate-soft-enter flex-1 rounded-xl border px-3 py-1.5 text-xs font-bold backdrop-blur-md ${
                  feedback.type === "success"
                    ? "border-emerald-300 bg-emerald-50/90 text-emerald-950"
                    : "border-rose-300 bg-rose-50/90 text-rose-900"
                }`}
              >
                {feedback.text}
              </div>
            )}
            {mode === "local-demo" && (
              <div className="rounded-xl border border-amber-300/80 bg-amber-50/85 px-3 py-1 text-[11px] font-bold text-amber-950 backdrop-blur-md">
                लोकल डेमो मोड
              </div>
            )}
          </div>
        )}

        {activeTab === "panel" ? (
          <>
            {/* Top 4 Live Status Cards */}
            <section
              aria-label="लाइव क्लिनिक स्टेटस"
              className="grid shrink-0 grid-cols-2 gap-2.5 md:grid-cols-4"
            >
              <div
                data-tactile="true"
                className="glass-card tactile-surface rounded-2xl p-2.5 sm:p-3"
              >
                <p className="text-[11px] font-bold text-teal-900/70">
                  केबिन / कुर्सी स्टेटस
                </p>
                {inCabinToken ? (
                  <>
                    <p className="mt-0.5 text-base font-extrabold text-teal-800 sm:text-lg">
                      मरीज़ अंदर है - टोकन{" "}
                      <span className="font-mono">
                        {formatTokenNumber(inCabinToken.tokenNumber)}
                      </span>
                    </p>
                    <p className="truncate text-xs font-semibold text-slate-600">
                      {inCabinToken.patientName} ({inCabinToken.mobileNumber})
                    </p>
                  </>
                ) : (
                  <>
                    <p className="mt-0.5 text-lg font-extrabold text-slate-900 sm:text-xl">
                      खाली है (Empty)
                    </p>
                    <p className="text-xs font-medium text-slate-500">
                      अगला मरीज़ बुलाने के लिए तैयार
                    </p>
                  </>
                )}
              </div>

              <div
                data-tactile="true"
                className="glass-card tactile-surface rounded-2xl p-2.5 sm:p-3"
              >
                <p className="text-[11px] font-bold text-teal-900/70">
                  कुल वेटिंग
                </p>
                <p className="mt-0.5 font-mono text-2xl font-extrabold tabular-nums text-slate-900 sm:text-3xl">
                  {waitingTokens.length}
                </p>
                <p className="text-xs font-medium text-slate-500">
                  {waitingTokens.length > 0
                    ? `अगला: ${formatTokenNumber(waitingTokens[0].tokenNumber)}`
                    : "कतार खाली है"}
                </p>
              </div>

              <div
                data-tactile="true"
                className="glass-card tactile-surface rounded-2xl p-2.5 sm:p-3"
              >
                <p className="text-[11px] font-bold text-teal-900/70">
                  होल्ड पर
                </p>
                <p className="mt-0.5 font-mono text-2xl font-extrabold tabular-nums text-rose-700 sm:text-3xl">
                  {holdTokens.length}
                </p>
                <p className="text-xs font-medium text-slate-500">
                  30-मिनट ऑटो-डिलीट
                </p>
              </div>

              <div
                data-tactile="true"
                className="glass-card tactile-surface rounded-2xl p-2.5 sm:p-3"
              >
                <p className="text-[11px] font-bold text-teal-900/70">
                  अनुमानित खाली समय
                </p>
                <p className="mt-0.5 text-xl font-extrabold tabular-nums text-slate-900 sm:text-2xl">
                  {formatClockTime(estimatedFreeTimestamp)}
                </p>
                <p className="text-xs font-medium text-slate-500">
                  {waitingTokens.length === 0
                    ? "अभी खाली (0m)"
                    : `${formatWaitDuration(estimatedWaitMinutes)} (${waitingTokens.length} × ${CONSULTATION_MINUTES}m)`}
                </p>
              </div>
            </section>

            {/* Main 4 Action Controls */}
            <section
              aria-label="डॉक्टर एक्शन कंट्रोल"
              className="grid flex-1 grid-cols-1 gap-2.5 md:min-h-0 md:grid-cols-12"
            >
              <div className="flex flex-col justify-between gap-2 md:col-span-6">
                {/* 1. Complete & Next */}
                <button
                  type="button"
                  disabled={
                    busyAction !== null ||
                    (!inCabinToken && waitingTokens.length === 0)
                  }
                  onClick={() =>
                    runAction(
                      "next",
                      () => completeAndNextClinic(clinic.id),
                      inCabinToken
                        ? "मरीज़ पूरा हुआ — अगला नंबर केबिन में बुलाया गया।"
                        : "पहला वेटिंग मरीज़ केबिन में बुलाया गया।"
                    )
                  }
                  className="tactile-surface flex flex-1 items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-teal-800 to-emerald-700 px-4 py-3 text-left text-white shadow-md hover:from-teal-900 hover:to-emerald-800 disabled:cursor-not-allowed disabled:from-slate-300 disabled:to-slate-300 disabled:text-slate-600"
                >
                  <div className="min-w-0">
                    <span className="block text-base font-extrabold sm:text-lg">
                      काम पूरा / अगला बुलाएँ (Complete &amp; Next)
                    </span>
                    <span className="mt-0.5 block truncate text-xs font-medium opacity-90">
                      {waitingTokens.length > 0
                        ? `अगला: ${formatTokenNumber(
                            waitingTokens[0].tokenNumber
                          )} — ${waitingTokens[0].patientName}`
                        : inCabinToken
                          ? "वर्तमान जांच पूरी करें (कोई वेटिंग नहीं)"
                          : "अभी कोई मरीज़ वेटिंग में नहीं है"}
                    </span>
                  </div>
                  <CheckCircle2 className="h-7 w-7 shrink-0" />
                </button>

                {/* 2. Put on Hold */}
                <button
                  type="button"
                  disabled={busyAction !== null || !inCabinToken}
                  onClick={() =>
                    runAction(
                      "hold",
                      () => putCurrentOnHoldClinic(clinic.id),
                      "मरीज़ को 30 मिनट के होल्ड पर डाला गया और अगला नंबर बुलाया गया।"
                    )
                  }
                  className="tactile-surface flex flex-1 items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-amber-600 to-orange-600 px-4 py-3 text-left text-white shadow-md hover:from-amber-700 hover:to-orange-700 disabled:cursor-not-allowed disabled:from-slate-300 disabled:to-slate-300 disabled:text-slate-600"
                >
                  <div className="min-w-0">
                    <span className="block text-base font-extrabold sm:text-lg">
                      मरीज़ नहीं आया / होल्ड करें (Put on Hold)
                    </span>
                    <span className="mt-0.5 block truncate text-xs font-medium opacity-95">
                      30 मिनट टाइमर शुरू होगा और अगला मरीज़ अंदर बुलाया जाएगा
                    </span>
                  </div>
                  <UserX className="h-7 w-7 shrink-0" />
                </button>

                {/* 3. Open / Delayed / Close Clinic */}
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => {
                    setDelayNoteInput(clinic.statusNote);
                    setShowStatusModal(true);
                  }}
                  className={`tactile-surface glass-card-strong flex flex-1 items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 text-left ${
                    clinic.isOpenStatus === "open"
                      ? "border-teal-900/25 text-slate-900"
                      : clinic.isOpenStatus === "delayed"
                        ? "border-amber-400 bg-amber-50/90 text-amber-950"
                        : "border-rose-400 bg-rose-50/85 text-rose-950"
                  }`}
                >
                  <div className="min-w-0">
                    <span className="block text-base font-extrabold sm:text-lg">
                      क्लिनिक खोलें / बंद करें (Open / Delayed / Close)
                    </span>
                    <span className="mt-0.5 block truncate text-xs font-semibold opacity-80">
                      {clinic.isOpenStatus === "open"
                        ? "अभी खुला है — बदलने या देरी नोट के लिए दबाएं"
                        : clinic.isOpenStatus === "delayed"
                          ? `देरी से: ${clinic.statusNote || "समय नोट सेट करें"}`
                          : "अभी क्लिनिक बंद है — खोलने के लिए दबाएं"}
                    </span>
                  </div>
                  <Power
                    className={`h-7 w-7 shrink-0 ${
                      clinic.isOpenStatus === "open"
                        ? "text-emerald-700"
                        : clinic.isOpenStatus === "delayed"
                          ? "text-amber-600"
                          : "text-rose-600"
                    }`}
                  />
                </button>
              </div>

              {/* 4. Compact Hold List */}
              <div className="glass-card flex flex-col overflow-hidden rounded-2xl md:col-span-6 md:min-h-0">
                <div className="flex shrink-0 items-center justify-between border-b border-teal-900/10 bg-white/55 px-3.5 py-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveListTab("hold")}
                      className={`tactile-surface rounded-xl px-2.5 py-1 text-xs font-extrabold transition ${
                        activeListTab === "hold"
                          ? "bg-rose-700 text-white shadow-xs"
                          : "text-slate-600 hover:bg-white/80"
                      }`}
                    >
                      होल्ड लिस्ट ({holdTokens.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveListTab("waiting")}
                      className={`tactile-surface rounded-xl px-2.5 py-1 text-xs font-extrabold transition ${
                        activeListTab === "waiting"
                          ? "bg-teal-900 text-white shadow-xs"
                          : "text-slate-600 hover:bg-white/80"
                      }`}
                    >
                      वेटिंग ({waitingTokens.length})
                    </button>
                  </div>
                  <span className="text-[11px] font-semibold text-teal-900/65">
                    {activeListTab === "hold" ? "30-मिनट टाइमर" : "कतार क्रम"}
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto">
                  {activeListTab === "hold" ? (
                    holdTokens.length === 0 ? (
                      <div className="flex h-full min-h-[100px] items-center justify-center px-4 text-center text-xs font-semibold text-slate-400">
                        अभी कोई मरीज़ होल्ड पर नहीं है।
                      </div>
                    ) : (
                      <ul className="divide-y divide-teal-900/10">
                        {holdTokens.map((token) => {
                          const expiresAt = getHoldExpiresAt(
                            token.holdStartedAt
                          );
                          const minsLeft = Math.max(
                            1,
                            Math.ceil((expiresAt - nowMs) / 60_000)
                          );
                          return (
                            <li
                              key={token.id}
                              className="animate-soft-enter flex items-center justify-between gap-2 px-3.5 py-2"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <span className="inline-flex h-9 min-w-[2.75rem] shrink-0 items-center justify-center rounded-xl bg-rose-100/90 px-1.5 font-mono text-sm font-extrabold text-rose-900">
                                  {formatTokenNumber(token.tokenNumber)}
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-extrabold text-slate-900">
                                    {token.patientName}
                                  </p>
                                  <p className="flex items-center gap-1.5 text-[11px] font-bold text-rose-700">
                                    <Clock className="h-3 w-3 shrink-0" />
                                    <span>{minsLeft}m शेष</span>
                                    <span>•</span>
                                    <LiveCountdown expiresAt={expiresAt} />
                                  </p>
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={busyAction !== null}
                                  onClick={() =>
                                    runAction(
                                      `restore_${token.id}`,
                                      () =>
                                        restoreHoldTokenClinic(
                                          clinic.id,
                                          token.id
                                        ),
                                      "मरीज़ को वापस लाइन में ले लिया गया।"
                                    )
                                  }
                                  className="tactile-surface inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-teal-800 to-emerald-700 px-2.5 py-1.5 text-xs font-extrabold text-white shadow-xs hover:from-teal-900 hover:to-emerald-800 disabled:opacity-50"
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                  <span>वापस लाइन में लें (Restore)</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={busyAction !== null}
                                  onClick={() =>
                                    runAction(
                                      `del_${token.id}`,
                                      () =>
                                        deleteClinicToken(clinic.id, token.id),
                                      "टोकन हटाया गया।"
                                    )
                                  }
                                  title="हटाएं"
                                  className="tactile-surface rounded-xl border border-slate-200 bg-white/80 p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )
                  ) : waitingTokens.length === 0 ? (
                    <div className="flex h-full min-h-[100px] items-center justify-center px-4 text-center text-xs font-semibold text-slate-400">
                      वेटिंग कतार खाली है।
                    </div>
                  ) : (
                    <ul className="divide-y divide-teal-900/10">
                      {waitingTokens.map((token, idx) => (
                        <li
                          key={token.id}
                          className="animate-soft-enter flex items-center justify-between gap-2 px-3.5 py-2"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="inline-flex h-9 min-w-[2.75rem] shrink-0 items-center justify-center rounded-xl border border-teal-900/15 bg-white/80 px-1.5 font-mono text-sm font-extrabold text-slate-900">
                              {formatTokenNumber(token.tokenNumber)}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-extrabold text-slate-900">
                                {token.patientName}
                              </p>
                              <p className="text-[11px] font-medium text-slate-500">
                                #{idx + 1} वेटिंग • {token.mobileNumber}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() =>
                              runAction(
                                `del_${token.id}`,
                                () => deleteClinicToken(clinic.id, token.id),
                                "टोकन हटाया गया।"
                              )
                            }
                            title="हटाएं"
                            className="tactile-surface rounded-xl border border-slate-200 bg-white/80 p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </section>

            {/* Quick Restart Day Card */}
            <section aria-label="नया दिन रीसेट" className="shrink-0">
              <RestartDayCard
                nextTokenNumber={clinic.nextTokenNumber}
                busy={busyAction !== null}
                compact
                onConfirmReset={() =>
                  runAction(
                    "reset",
                    () => resetDayClinic(clinic.id),
                    "नया दिन शुरू! कतार साफ़ हो गई है और टोकन #01 से शुरू होगा।"
                  )
                }
              />
            </section>
          </>
        ) : (
          /* TAB 2: SOLO MODE EXCLUSIVE SUBSCRIPTION */
          <div className="flex flex-1 items-center justify-center">
            <div className="glass-card-strong animate-soft-enter w-full max-w-md rounded-3xl p-6 ring-2 ring-teal-700/80">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-teal-900">
                  <Sparkles className="h-4 w-4 text-teal-700" />
                  {soloPlan.name}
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
                {soloPlan.priceLabel}
              </p>
              {soloPlan.yearlyNote && (
                <p className="mt-1 inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-extrabold text-emerald-800">
                  {soloPlan.yearlyNote}
                </p>
              )}
              <p className="mt-2.5 text-xs font-medium leading-relaxed text-slate-600">
                {soloPlan.description}
              </p>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() =>
                  runAction(
                    "solo_renew",
                    () =>
                      updateClinicSubscription(
                        clinic.id,
                        "active",
                        soloPlan.id
                      ),
                    `${soloPlan.name} प्लान सक्रिय / रिन्यू हो गया!`
                  )
                }
                className="tactile-surface mt-5 w-full rounded-2xl bg-gradient-to-r from-teal-800 to-emerald-700 py-3 text-sm font-extrabold text-white shadow-md hover:from-teal-900 hover:to-emerald-800 disabled:opacity-50"
              >
                {clinic.subscriptionStatus === "active"
                  ? "सक्रिय प्लान रिन्यू करें (Renew Solo)"
                  : "प्लान सक्रिय करें (Activate Solo)"}
              </button>
            </div>
          </div>
        )}
      </main>

      {/* 2-Tab Bottom Navigation Bar */}
      <nav
        aria-label="सोलो एडमिन नेविगेशन"
        className="glass-header shrink-0 border-t border-teal-900/15"
      >
        <div className="mx-auto grid max-w-5xl grid-cols-2 gap-2 px-3 py-1.5 sm:px-5">
          <button
            type="button"
            onClick={() => setActiveTab("panel")}
            className={`tactile-surface flex items-center justify-center gap-2 rounded-2xl py-2 text-xs font-extrabold transition ${
              activeTab === "panel"
                ? "bg-teal-800 text-white shadow-sm"
                : "text-slate-700 hover:bg-white/80"
            }`}
          >
            <LayoutDashboard className="h-4 w-4" />
            <span>डॉक्टर पैनल (Doctor Panel)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("subscription")}
            className={`tactile-surface flex items-center justify-center gap-2 rounded-2xl py-2 text-xs font-extrabold transition ${
              activeTab === "subscription"
                ? "bg-teal-800 text-white shadow-sm"
                : "text-slate-700 hover:bg-white/80"
            }`}
          >
            <CreditCard className="h-4 w-4" />
            <span>सब्सक्रिप्शन (Subscription)</span>
          </button>
        </div>
      </nav>

      {/* 3-State Clinic Status Modal */}
      {showStatusModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-card-strong animate-modal-pop w-full max-w-sm rounded-3xl p-5 space-y-3.5">
            <div className="flex items-center justify-between border-b border-teal-900/10 pb-2.5">
              <h2 className="text-base font-extrabold text-slate-900">
                क्लिनिक स्टेटस चुनें
              </h2>
              <button
                type="button"
                onClick={() => setShowStatusModal(false)}
                className="tactile-surface rounded-xl p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleSetStatus("open", "")}
              className="tactile-surface w-full rounded-2xl bg-emerald-700 py-3 text-sm font-extrabold text-white"
            >
              क्लिनिक खुला है (Open)
            </button>

            <div className="rounded-2xl border border-amber-300 bg-amber-50/80 p-3 space-y-2">
              <label className="flex items-center gap-1 text-xs font-extrabold text-amber-950">
                <Clock className="h-3.5 w-3.5" />
                <span>देरी से खुलेगा (Delayed) — समय / सूचना लिखें:</span>
              </label>
              <input
                type="text"
                value={delayNoteInput}
                onChange={(e) => setDelayNoteInput(e.target.value)}
                placeholder="जैसे: आज शनिवार है, डॉक्टर साहब 12:30 बजे बैठेंगे"
                className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
              />
              <button
                type="button"
                onClick={() => handleSetStatus("delayed", delayNoteInput)}
                className="tactile-surface w-full rounded-xl bg-amber-600 py-2.5 text-xs font-extrabold text-white"
              >
                देरी से खुलेगा सेट करें (Set Delayed)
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
