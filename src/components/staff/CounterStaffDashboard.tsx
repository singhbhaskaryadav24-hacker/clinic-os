"use client";

import { useEffect, useRef, useState } from "react";
import {
  BellRing,
  Clock,
  LogOut,
  Plus,
  QrCode,
  RotateCcw,
  UserCheck,
  Users,
  UserX,
} from "lucide-react";
import { LiveCountdown } from "@/components/LiveCountdown";
import { ClinicQrModal } from "@/components/admin/ClinicQrModal";
import { StaffSelfWorkspace } from "@/components/staff/StaffSelfWorkspace";
import {
  bookClinicToken,
  putCurrentOnHoldClinic,
  putWaitingTokenOnHoldClinic,
  requeueMissedAfterTwo,
  restoreHoldTokenClinic,
} from "@/lib/clinic-service";
import { DerivedQueueState, getHoldExpiresAt } from "@/lib/queue-math";
import { formatTokenNumber } from "@/lib/time";
import {
  ClinicRecord,
  ClinicStaff,
  StaffAttendance,
  StaffPayroll,
} from "@/lib/types";

interface CounterStaffDashboardProps {
  clinic: ClinicRecord;
  member: ClinicStaff;
  attendance: StaffAttendance[];
  payroll: StaffPayroll[];
  derived: DerivedQueueState;
  onLogout: () => void;
}

function formatOrdinalPosition(idx: number): string {
  if (idx === 0) return "1st Next";
  if (idx === 1) return "2nd";
  if (idx === 2) return "3rd";
  return `${idx + 1}th`;
}

export function CounterStaffDashboard({
  clinic,
  member,
  attendance,
  payroll,
  derived,
  onLogout,
}: CounterStaffDashboardProps) {
  const [tab, setTab] = useState<"desk" | "self">("desk");
  const [walkInName, setWalkInName] = useState("");
  const [walkInMobile, setWalkInMobile] = useState("");
  const [busy, setBusy] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const { inCabinToken, waitingTokens, holdTokens, missedTokens } = derived;
  const lastCabinIdRef = useRef<string | null>(inCabinToken?.id ?? null);
  const [cabinFlash, setCabinFlash] = useState(false);

  // Visually highlight newly called token whenever Doctor taps Call Next inside cabin
  useEffect(() => {
    const currentId = inCabinToken?.id ?? null;
    if (currentId && currentId !== lastCabinIdRef.current) {
      lastCabinIdRef.current = currentId;
      setCabinFlash(true);
      const t = window.setTimeout(() => setCabinFlash(false), 4500);
      return () => window.clearTimeout(t);
    }
    lastCabinIdRef.current = currentId;
  }, [inCabinToken?.id]);

  const notify = (type: "success" | "error", text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 3000);
  };

  const handleWalkInBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const created = await bookClinicToken({
        clinicId: clinic.id,
        patientName: walkInName,
        mobileNumber: walkInMobile,
      });
      setWalkInName("");
      setWalkInMobile("");
      notify(
        "success",
        `वॉक-इन टोकन ${formatTokenNumber(created.tokenNumber)} (${created.patientName}) जोड़ा गया।`
      );
    } catch (err) {
      notify("error", (err as Error).message || "टोकन जोड़ने में त्रुटि।");
    } finally {
      setBusy(false);
    }
  };

  const handleHoldCurrent = async () => {
    setBusy(true);
    try {
      await putCurrentOnHoldClinic(clinic.id);
      notify("success", "मरीज़ को 30 मिनट के होल्ड पर डाला गया।");
    } catch (err) {
      notify("error", (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleHoldWaiting = async (tokenId: string) => {
    setBusy(true);
    try {
      await putWaitingTokenOnHoldClinic(clinic.id, tokenId);
      notify("success", "मरीज़ को 30 मिनट के होल्ड पर डाला गया।");
    } catch (err) {
      notify("error", (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreHoldFirst = async (tokenId: string) => {
    setBusy(true);
    try {
      await restoreHoldTokenClinic(clinic.id, tokenId);
      notify(
        "success",
        "मरीज़ को केबिन के तुरंत बाद (1st Next) कतार में वापस ले लिया गया!"
      );
    } catch (err) {
      notify("error", (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleRequeueAfterTwo = async (tokenId: string) => {
    setBusy(true);
    try {
      await requeueMissedAfterTwo(clinic.id, tokenId);
      notify(
        "success",
        "मरीज़ को 2 वेटिंग मरीज़ों के बाद वापस कतार में जोड़ा गया!"
      );
    } catch (err) {
      notify("error", (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="shrink-0 border-b border-teal-950/20 bg-gradient-to-r from-[#0C3531] via-[#0F3F3A] to-[#114842] text-white shadow-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
          <div className="min-w-0">
            <h1 className="truncate text-sm font-extrabold sm:text-base">
              {member.name} • Counter Desk
            </h1>
            <p className="truncate text-[11px] text-emerald-100/80">
              {clinic.clinicName} ({clinic.doctorName})
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab("desk")}
              className={`tactile-surface rounded-xl px-2.5 py-1.5 text-xs font-extrabold ${
                tab === "desk"
                  ? "bg-emerald-500 text-slate-950"
                  : "bg-white/10 text-white"
              }`}
            >
              काउंटर
            </button>
            <button
              type="button"
              onClick={() => setTab("self")}
              className={`tactile-surface inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-extrabold ${
                tab === "self"
                  ? "bg-emerald-500 text-slate-950"
                  : "bg-white/10 text-white"
              }`}
            >
              <UserCheck className="h-3.5 w-3.5" />
              <span>हाजिरी/सैलरी</span>
            </button>
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              title="क्लिनिक QR कोड"
              aria-label="क्लिनिक QR कोड"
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

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-3 p-3 sm:p-4">
        {toast && (
          <div
            className={`animate-soft-enter rounded-xl border px-3 py-2 text-xs font-bold ${
              toast.type === "success"
                ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                : "border-rose-300 bg-rose-50 text-rose-900"
            }`}
          >
            {toast.text}
          </div>
        )}

        {tab === "self" ? (
          <StaffSelfWorkspace
            clinic={clinic}
            member={member}
            attendance={attendance}
            payroll={payroll}
          />
        ) : (
          <div className="space-y-3">
            {/* 1. Live Cabin Call Alert Banner (Token # + Patient Name) */}
            <section
              aria-label="लाइव केबिन कॉल"
              className={`glass-card-strong rounded-3xl border-2 p-4 transition-all ${
                cabinFlash
                  ? "animate-open-glow border-emerald-500 bg-emerald-50/95"
                  : "border-teal-800/25"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3.5">
                  <span
                    className={`inline-flex h-13 min-w-[4rem] shrink-0 items-center justify-center rounded-2xl px-3 font-mono text-2xl font-extrabold text-white shadow-sm ${
                      inCabinToken
                        ? "bg-gradient-to-br from-teal-800 to-emerald-700"
                        : "bg-slate-400"
                    }`}
                  >
                    {inCabinToken
                      ? formatTokenNumber(inCabinToken.tokenNumber)
                      : "--"}
                  </span>
                  <div className="min-w-0">
                    <p className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-teal-800 uppercase">
                      <BellRing
                        className={`h-3.5 w-3.5 ${
                          cabinFlash ? "animate-bounce text-emerald-600" : ""
                        }`}
                      />
                      <span>अभी केबिन में बुलाया गया (Live Cabin Call)</span>
                    </p>
                    <p className="truncate text-lg font-extrabold text-slate-900 sm:text-xl">
                      {inCabinToken
                        ? `${formatTokenNumber(inCabinToken.tokenNumber)} — ${inCabinToken.patientName}`
                        : "अभी केबिन खाली है"}
                    </p>
                    {inCabinToken && (
                      <p className="font-mono text-xs font-semibold text-slate-500">
                        मो: {inCabinToken.mobileNumber}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="rounded-2xl border border-teal-200/80 bg-teal-50/85 px-3.5 py-2 text-center">
                    <p className="text-[10px] font-bold text-teal-900/70">
                      कुल वेटिंग
                    </p>
                    <p className="font-mono text-lg font-extrabold text-teal-950">
                      {waitingTokens.length} मरीज़
                    </p>
                  </div>

                  {inCabinToken && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleHoldCurrent}
                      className="tactile-surface inline-flex items-center gap-1.5 rounded-2xl bg-amber-600 px-3.5 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-amber-700 disabled:opacity-50"
                    >
                      <UserX className="h-4 w-4" />
                      <span>मरीज़ नहीं आया (30m Hold)</span>
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* 2. Walk-in Booking + Complete Live Waiting Queue + Hold & Missed */}
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
              {/* Quick Walk-In Form */}
              <form
                onSubmit={handleWalkInBook}
                className="glass-card-strong space-y-2.5 rounded-2xl p-4 lg:col-span-3"
              >
                <h2 className="text-sm font-extrabold text-slate-900">
                  1-क्लिक वॉक-इन टोकन
                </h2>
                <input
                  type="text"
                  value={walkInName}
                  onChange={(e) => setWalkInName(e.target.value)}
                  placeholder="मरीज़ का नाम"
                  required
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold"
                />
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={walkInMobile}
                  onChange={(e) =>
                    setWalkInMobile(
                      e.target.value.replace(/\D/g, "").slice(0, 10)
                    )
                  }
                  placeholder="10-अंक मोबाइल नंबर"
                  required
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm font-semibold"
                />
                <button
                  type="submit"
                  disabled={busy || clinic.isOpenStatus === "closed"}
                  className="tactile-surface inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-800 to-emerald-700 py-2.5 text-xs font-extrabold text-white disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  <span>वॉक-इन टोकन जोड़ें</span>
                </button>
                <p className="text-[11px] font-bold text-teal-900">
                  कुल वेटिंग: {waitingTokens.length} मरीज़
                </p>
              </form>

              {/* Complete Live Waiting Queue List */}
              <div className="glass-card flex flex-col overflow-hidden rounded-2xl lg:col-span-5">
                <div className="flex items-center justify-between border-b border-teal-900/10 bg-white/65 px-3.5 py-2.5">
                  <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                    <Users className="h-3.5 w-3.5 text-teal-700" />
                    <span>कुल वेटिंग / लाइव कतार ({waitingTokens.length} मरीज़)</span>
                  </h3>
                  <span className="text-[11px] font-bold text-teal-800">
                    Real-Time Queue
                  </span>
                </div>

                <div className="max-h-72 flex-1 overflow-y-auto divide-y divide-teal-900/10">
                  {waitingTokens.length === 0 ? (
                    <p className="p-6 text-center text-xs font-semibold text-slate-400">
                      अभी कोई मरीज़ वेटिंग कतार में नहीं है।
                    </p>
                  ) : (
                    waitingTokens.map((t, idx) => (
                      <div
                        key={t.id}
                        className="animate-soft-enter flex items-center justify-between gap-2 px-3.5 py-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={`inline-flex h-6 shrink-0 items-center rounded-full px-2 text-[10px] font-extrabold ${
                              idx === 0
                                ? "bg-emerald-100 text-emerald-900"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {formatOrdinalPosition(idx)}
                          </span>
                          <span className="inline-flex h-8 min-w-[2.5rem] shrink-0 items-center justify-center rounded-lg border border-teal-900/15 bg-white px-1.5 font-mono text-xs font-extrabold text-slate-900">
                            {formatTokenNumber(t.tokenNumber)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-extrabold text-slate-900">
                              {t.patientName}
                            </p>
                            <p className="font-mono text-[10px] text-slate-500">
                              {t.mobileNumber}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleHoldWaiting(t.id)}
                          title="30 मिनट होल्ड पर डालें"
                          className="tactile-surface shrink-0 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[10px] font-extrabold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                        >
                          Hold
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Active Hold (< 30m -> 1st Next) & Expired Missed History (>= 30m -> After 2) */}
              <div className="flex flex-col gap-3 lg:col-span-4">
                {/* Active Hold List */}
                <div className="glass-card flex flex-col overflow-hidden rounded-2xl">
                  <div className="border-b border-teal-900/10 bg-white/60 px-3.5 py-2">
                    <h3 className="text-xs font-extrabold text-slate-900">
                      होल्ड लिस्ट (&lt; 30m • 1st Next) • {holdTokens.length}
                    </h3>
                  </div>
                  <div className="max-h-36 overflow-y-auto divide-y divide-teal-900/10">
                    {holdTokens.length === 0 ? (
                      <p className="p-4 text-center text-xs text-slate-400">
                        कोई मरीज़ होल्ड पर नहीं है।
                      </p>
                    ) : (
                      holdTokens.map((t) => (
                        <div
                          key={t.id}
                          className="flex items-center justify-between gap-2 px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-extrabold text-slate-900">
                              {formatTokenNumber(t.tokenNumber)} — {t.patientName}
                            </p>
                            <p className="flex items-center gap-1 text-[11px] font-bold text-rose-700">
                              <Clock className="h-3 w-3" />
                              <LiveCountdown
                                expiresAt={getHoldExpiresAt(t.holdStartedAt)}
                              />
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleRestoreHoldFirst(t.id)}
                            className="tactile-surface inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-[10px] font-extrabold text-white hover:bg-emerald-800"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>वापस लें (1st Next)</span>
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Missed History (>= 30m) */}
                <div className="glass-card flex flex-col overflow-hidden rounded-2xl">
                  <div className="border-b border-rose-200/80 bg-rose-50/70 px-3.5 py-2">
                    <h3 className="text-xs font-extrabold text-rose-950">
                      Missed History (&gt;= 30m) • {missedTokens.length}
                    </h3>
                  </div>
                  <div className="max-h-36 overflow-y-auto divide-y divide-rose-100">
                    {missedTokens.length === 0 ? (
                      <p className="p-4 text-center text-xs text-slate-400">
                        कोई Missed टोकन नहीं है।
                      </p>
                    ) : (
                      missedTokens.map((t) => (
                        <div
                          key={t.id}
                          className="flex items-center justify-between gap-2 px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-extrabold text-slate-900">
                              {formatTokenNumber(t.tokenNumber)} — {t.patientName}
                            </p>
                            <p className="font-mono text-[10px] text-slate-500">
                              {t.mobileNumber}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleRequeueAfterTwo(t.id)}
                            className="tactile-surface inline-flex shrink-0 items-center gap-1 rounded-lg bg-teal-800 px-2.5 py-1.5 text-[10px] font-extrabold text-white hover:bg-teal-900"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>2 मरीज़ों के बाद जोड़ें (Re-queue after 2)</span>
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      <ClinicQrModal
        open={showQrModal}
        slug={clinic.slug}
        clinicName={clinic.clinicName}
        doctorName={clinic.doctorName}
        onClose={() => setShowQrModal(false)}
      />
    </div>
  );
}
