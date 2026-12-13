"use client";

import { Clock, LogOut, Stethoscope } from "lucide-react";
import { StaffSelfWorkspace } from "@/components/staff/StaffSelfWorkspace";
import {
  ClinicRecord,
  ClinicStaff,
  StaffAttendance,
  StaffPayroll,
} from "@/lib/types";

interface AssistantStaffDashboardProps {
  clinic: ClinicRecord;
  member: ClinicStaff;
  attendance: StaffAttendance[];
  payroll: StaffPayroll[];
  onLogout: () => void;
}

export function AssistantStaffDashboard({
  clinic,
  member,
  attendance,
  payroll,
  onLogout,
}: AssistantStaffDashboardProps) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="shrink-0 border-b border-teal-950/20 bg-gradient-to-r from-[#0C3531] via-[#0F3F3A] to-[#114842] text-white shadow-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-400/20 text-emerald-200">
              <Stethoscope className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-extrabold sm:text-base">
                {member.name} • Assistant Staff
              </h1>
              <p className="truncate text-[11px] text-emerald-100/80">
                {clinic.clinicName} ({clinic.doctorName})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            title="लॉगआउट"
            className="tactile-surface inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
          >
            <LogOut className="h-4 w-4" />
            <span>लॉगआउट</span>
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-3 p-4">
        {/* Duty & Clinic Live Status Card */}
        <section className="glass-card-strong flex flex-wrap items-center justify-between gap-3 rounded-3xl p-4">
          <div>
            <p className="text-[11px] font-bold text-teal-900/70">
              ड्यूटी व क्लिनिक स्टेटस
            </p>
            <p className="mt-0.5 text-base font-extrabold text-slate-900">
              Medicine Explainer / Clinic Assistant
            </p>
            {clinic.isOpenStatus === "delayed" && clinic.statusNote && (
              <p className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-amber-800">
                <Clock className="h-3.5 w-3.5" />
                <span>{clinic.statusNote}</span>
              </p>
            )}
          </div>

          {clinic.isOpenStatus === "open" ? (
            <span className="animate-open-glow rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-extrabold text-emerald-900">
              क्लिनिक खुला है (Open)
            </span>
          ) : clinic.isOpenStatus === "delayed" ? (
            <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-extrabold text-amber-900">
              देरी से खुलेगा (Delayed)
            </span>
          ) : (
            <span className="animate-closed-glow rounded-full border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-extrabold text-rose-900">
              क्लिनिक बंद है (Closed)
            </span>
          )}
        </section>

        {/* Personal GPS Attendance, Calendar & PDF Salary Slip */}
        <StaffSelfWorkspace
          clinic={clinic}
          member={member}
          attendance={attendance}
          payroll={payroll}
        />
      </main>
    </div>
  );
}
