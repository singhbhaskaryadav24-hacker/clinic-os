"use client";

import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { FullDoctorDashboard } from "@/components/admin/FullDoctorDashboard";
import { PinLockScreen } from "@/components/admin/PinLockScreen";
import { SoloAdminDashboard } from "@/components/admin/SoloAdminDashboard";
import { useClinicWorkspace } from "@/hooks/useClinicWorkspace";
import { useLocalStorageValue } from "@/hooks/useLocalStorageValue";
import { DEFAULT_ADMIN_PIN, LOCAL_STORAGE_KEYS } from "@/lib/constants";

export function ClinicAdminPortal({ slug }: { slug: string }) {
  const { snapshot, derived, nowMs } = useClinicWorkspace(slug);
  const sessionKey = `${LOCAL_STORAGE_KEYS.ADMIN_SESSION_PREFIX}${slug}`;

  const {
    value: sessionValue,
    hydrated,
    setValue: setSessionValue,
  } = useLocalStorageValue(sessionKey);

  if (snapshot.notFound) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
        <div className="glass-card-strong max-w-sm rounded-3xl p-6">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-600" />
          <h1 className="mt-3 text-lg font-extrabold text-slate-900">
            क्लिनिक नहीं मिला
          </h1>
          <Link
            href="/"
            className="tactile-surface mt-4 inline-flex rounded-xl bg-teal-800 px-4 py-2 text-xs font-extrabold text-white"
          >
            मुख्य पेज पर जाएं
          </Link>
        </div>
      </div>
    );
  }

  if (!hydrated || !snapshot.clinic) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-sm font-bold text-teal-900/70">
        लोड हो रहा है...
      </div>
    );
  }

  const clinic = snapshot.clinic;

  if (sessionValue !== "authenticated") {
    return (
      <PinLockScreen
        title={clinic.doctorName}
        subtitle={`${clinic.clinicName} • डॉक्टर पैनल`}
        hintText={
          clinic.adminPin === DEFAULT_ADMIN_PIN
            ? `डिफ़ॉल्ट PIN: ${DEFAULT_ADMIN_PIN}`
            : "अपना 4-अंकों का Doctor PIN दर्ज करें"
        }
        photoUrl={clinic.doctorPhotoUrl}
        expectedPin={clinic.adminPin}
        synced={snapshot.synced}
        onUnlock={() => setSessionValue("authenticated")}
      />
    );
  }

  if (clinic.mode === "full") {
    return (
      <FullDoctorDashboard
        clinic={clinic}
        staff={snapshot.staff}
        attendance={snapshot.attendance}
        payroll={snapshot.payroll}
        mode={snapshot.mode}
        derived={derived}
        onLogout={() => setSessionValue(null)}
      />
    );
  }

  return (
    <SoloAdminDashboard
      clinic={clinic}
      mode={snapshot.mode}
      derived={derived}
      nowMs={nowMs}
      onLogout={() => setSessionValue(null)}
    />
  );
}
