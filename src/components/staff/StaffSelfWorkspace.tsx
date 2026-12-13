"use client";

import { useMemo, useState } from "react";
import {
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Download,
  IndianRupee,
  MapPin,
  Navigation,
  ShieldAlert,
} from "lucide-react";
import { markStaffAttendance } from "@/lib/clinic-service";
import { haversineDistanceMeters, requestCurrentPosition } from "@/lib/gps";
import { downloadSalarySlipPdf } from "@/lib/payroll-pdf";
import { calculateStaffMonthlyPayroll } from "@/lib/queue-math";
import {
  formatClockTime,
  formatCurrencyINR,
  getCurrentMonthKey,
  getTodayDateKey,
} from "@/lib/time";
import {
  ClinicRecord,
  ClinicStaff,
  StaffAttendance,
  StaffPayroll,
} from "@/lib/types";

interface StaffSelfWorkspaceProps {
  clinic: ClinicRecord;
  member: ClinicStaff;
  attendance: StaffAttendance[];
  payroll: StaffPayroll[];
}

export function StaffSelfWorkspace({
  clinic,
  member,
  attendance,
  payroll,
}: StaffSelfWorkspaceProps) {
  const [monthYear, setMonthYear] = useState(() => getCurrentMonthKey());
  const [checkingIn, setCheckingIn] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const todayKey = getTodayDateKey();

  const todayRecord = useMemo(
    () =>
      attendance.find(
        (a) => a.staffId === member.id && a.date === todayKey
      ) ?? null,
    [attendance, member.id, todayKey]
  );

  const monthAttendance = useMemo(
    () =>
      attendance
        .filter(
          (a) =>
            a.staffId === member.id && a.date.startsWith(`${monthYear}-`)
        )
        .sort((a, b) => b.date.localeCompare(a.date)),
    [attendance, member.id, monthYear]
  );

  const calculatedPayroll = useMemo(
    () =>
      calculateStaffMonthlyPayroll({
        staff: member,
        attendance,
        payrollRecords: payroll,
        monthYear,
      }),
    [member, attendance, payroll, monthYear]
  );

  const handleGpsCheckIn = async () => {
    setGpsStatus(null);
    if (clinic.gpsLat === null || clinic.gpsLng === null) {
      setGpsStatus({
        type: "error",
        text: "डॉक्टर साहब ने अभी क्लिनिक GPS लोकेशन सेट नहीं की है। कृपया डॉक्टर से सेटिंग्स में GPS लॉक करने को कहें।",
      });
      return;
    }

    setCheckingIn(true);
    try {
      const coords = await requestCurrentPosition();
      const distance = haversineDistanceMeters(
        coords.lat,
        coords.lng,
        clinic.gpsLat,
        clinic.gpsLng
      );

      if (distance > clinic.gpsRadiusMeters) {
        setGpsStatus({
          type: "error",
          text: `आप क्लिनिक से ${Math.round(distance)} मीटर दूर हैं। हाजिरी केवल क्लिनिक के ${clinic.gpsRadiusMeters}m दायरे में ही लगेगी।`,
        });
        return;
      }

      await markStaffAttendance({
        clinicId: clinic.id,
        staffId: member.id,
        date: todayKey,
        status: "present",
        markedBy: "gps",
      });
      setGpsStatus({
        type: "success",
        text: "GPS सत्यापित! आज की हाजिरी (Present) सफलतापूर्वक दर्ज हो गई।",
      });
    } catch (err) {
      setGpsStatus({
        type: "error",
        text: (err as Error).message || "GPS हाजिरी में समस्या आई।",
      });
    } finally {
      setCheckingIn(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* 1. GPS Geo-Fenced Attendance Card */}
      <div className="glass-card-strong rounded-3xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
              <MapPin className="h-4 w-4 text-teal-700" />
              <span>आज की GPS हाजिरी ({todayKey})</span>
            </h2>
            <p className="mt-0.5 text-xs font-medium text-slate-600">
              {todayRecord ? (
                todayRecord.status === "present" ? (
                  <span className="font-extrabold text-emerald-800">
                    आज Present दर्ज है
                    {todayRecord.checkInTime
                      ? ` • ${formatClockTime(todayRecord.checkInTime)}`
                      : ""}
                  </span>
                ) : (
                  <span className="font-extrabold text-rose-700">
                    आज Absent दर्ज है
                  </span>
                )
              ) : (
                "क्लिनिक पहुँचकर 1-टैप GPS हाजिरी लगाएं"
              )}
            </p>
          </div>

          <button
            type="button"
            disabled={checkingIn || todayRecord?.status === "present"}
            onClick={handleGpsCheckIn}
            className={`tactile-surface inline-flex items-center gap-2 rounded-2xl px-4 py-3 text-xs font-extrabold shadow-sm ${
              todayRecord?.status === "present"
                ? "bg-emerald-100 text-emerald-900"
                : "bg-gradient-to-r from-teal-800 to-emerald-700 text-white hover:from-teal-900 hover:to-emerald-800"
            } disabled:opacity-75`}
          >
            {todayRecord?.status === "present" ? (
              <>
                <CheckCircle2 className="h-4 w-4" />
                <span>Present Marked</span>
              </>
            ) : (
              <>
                <Navigation className="h-4 w-4" />
                <span>
                  {checkingIn ? "GPS जांच..." : "1-Tap GPS Check-In"}
                </span>
              </>
            )}
          </button>
        </div>

        {gpsStatus && (
          <div
            className={`animate-soft-enter mt-3 flex items-start gap-2 rounded-2xl border px-3 py-2 text-xs font-bold ${
              gpsStatus.type === "success"
                ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                : "border-rose-300 bg-rose-50 text-rose-900"
            }`}
          >
            {gpsStatus.type === "success" ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            ) : (
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
            )}
            <span>{gpsStatus.text}</span>
          </div>
        )}
      </div>

      {/* 2. Payroll & On-the-Fly Browser PDF Salary Slip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="glass-card rounded-3xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
              <IndianRupee className="h-4 w-4 text-teal-700" />
              <span>मेरी सैलरी व पेमेंट</span>
            </h3>
            <input
              type="month"
              value={monthYear}
              onChange={(e) => setMonthYear(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-2 py-1 font-mono text-xs font-bold"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-2xl bg-white/80 p-2.5">
              <p className="text-[11px] font-bold text-slate-500">मासिक वेतन</p>
              <p className="mt-0.5 font-mono text-sm font-extrabold text-slate-900">
                {formatCurrencyINR(member.monthlySalary)}
              </p>
            </div>
            <div className="rounded-2xl bg-white/80 p-2.5">
              <p className="text-[11px] font-bold text-slate-500">
                अनुपस्थिति कटौती
              </p>
              <p className="mt-0.5 font-mono text-sm font-extrabold text-rose-700">
                -{formatCurrencyINR(calculatedPayroll.deduction)}
              </p>
            </div>
            <div className="rounded-2xl bg-emerald-50/90 p-2.5">
              <p className="text-[11px] font-bold text-emerald-900">
                Net Payable
              </p>
              <p className="mt-0.5 font-mono text-base font-extrabold text-emerald-900">
                {formatCurrencyINR(calculatedPayroll.netPayable)}
              </p>
            </div>
            <div className="rounded-2xl bg-white/80 p-2.5">
              <p className="text-[11px] font-bold text-slate-500">
                भुगतान स्थिति
              </p>
              <p
                className={`mt-0.5 text-sm font-extrabold uppercase ${
                  calculatedPayroll.record?.paymentStatus === "paid"
                    ? "text-emerald-700"
                    : "text-amber-700"
                }`}
              >
                {calculatedPayroll.record?.paymentStatus === "paid"
                  ? "PAID"
                  : "PENDING"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              downloadSalarySlipPdf({
                clinic,
                staff: member,
                monthYear,
                presentDays: calculatedPayroll.presentDays,
                absentDays: calculatedPayroll.absentDays,
                netPayable: calculatedPayroll.netPayable,
                payrollRecord: calculatedPayroll.record,
              })
            }
            className="tactile-surface inline-flex w-full items-center justify-center gap-1.5 rounded-2xl bg-slate-900 py-2.5 text-xs font-extrabold text-white hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span>PDF Salary Slip डाउनलोड करें</span>
          </button>
        </div>

        {/* 3. Monthly Attendance Calendar Breakdown */}
        <div className="glass-card flex flex-col overflow-hidden rounded-3xl p-4">
          <div className="flex items-center justify-between pb-2">
            <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
              <CalendarCheck2 className="h-4 w-4 text-teal-700" />
              <span>हाजिरी कैलेंडर ({monthYear})</span>
            </h3>
            <span className="font-mono text-xs font-extrabold text-teal-900">
              P: {calculatedPayroll.presentDays} • A: {calculatedPayroll.absentDays}
            </span>
          </div>

          <div className="max-h-48 flex-1 overflow-y-auto divide-y divide-teal-900/10">
            {monthAttendance.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                इस महीने कोई हाजिरी रिकॉर्ड नहीं है।
              </p>
            ) : (
              monthAttendance.map((att) => (
                <div
                  key={att.id}
                  className="flex items-center justify-between py-2 text-xs"
                >
                  <span className="font-mono font-bold text-slate-700">
                    {att.date}
                  </span>
                  <div className="flex items-center gap-2">
                    {att.checkInTime && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <Clock className="h-3 w-3" />
                        {formatClockTime(att.checkInTime)}
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                        att.status === "present"
                          ? "bg-emerald-100 text-emerald-900"
                          : "bg-rose-100 text-rose-900"
                      }`}
                    >
                      {att.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
