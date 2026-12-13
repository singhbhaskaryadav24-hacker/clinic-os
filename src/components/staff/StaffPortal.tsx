"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertCircle, KeyRound, Phone, Stethoscope } from "lucide-react";
import { AssistantStaffDashboard } from "@/components/staff/AssistantStaffDashboard";
import { CounterStaffDashboard } from "@/components/staff/CounterStaffDashboard";
import { useClinicWorkspace } from "@/hooks/useClinicWorkspace";
import { useLocalStorageValue } from "@/hooks/useLocalStorageValue";
import { LOCAL_STORAGE_KEYS } from "@/lib/constants";

export function StaffPortal({ slug }: { slug: string }) {
  const { snapshot, derived } = useClinicWorkspace(slug);
  const sessionKey = `${LOCAL_STORAGE_KEYS.STAFF_SESSION_PREFIX}${slug}`;
  const {
    value: staffId,
    hydrated,
    setValue: setStaffId,
  } = useLocalStorageValue(sessionKey);

  const [mobile, setMobile] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (snapshot.notFound) {
    return (
      <div className="flex min-h-dvh items-center justify-center px-4 text-center">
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

  if (clinic.mode === "solo") {
    return (
      <div className="flex min-h-dvh items-center justify-center px-4 text-center">
        <div className="glass-card-strong max-w-sm rounded-3xl p-6">
          <Stethoscope className="mx-auto h-10 w-10 text-teal-700" />
          <h1 className="mt-3 text-base font-extrabold text-slate-900">
            {clinic.clinicName} Solo Mode में है
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            स्टाफ पोर्टल केवल Full Clinic OS Mode में उपलब्ध होता है।
          </p>
        </div>
      </div>
    );
  }

  const loggedInStaff = snapshot.staff.find(
    (s) => s.id === staffId && s.isActive
  );

  if (loggedInStaff) {
    if (loggedInStaff.role === "counter") {
      return (
        <CounterStaffDashboard
          clinic={clinic}
          member={loggedInStaff}
          attendance={snapshot.attendance}
          payroll={snapshot.payroll}
          derived={derived}
          onLogout={() => setStaffId(null)}
        />
      );
    }

    return (
      <AssistantStaffDashboard
        clinic={clinic}
        member={loggedInStaff}
        attendance={snapshot.attendance}
        payroll={snapshot.payroll}
        onLogout={() => setStaffId(null)}
      />
    );
  }

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanMobile = mobile.replace(/\D/g, "");
    const found = snapshot.staff.find(
      (s) => s.mobileNumber === cleanMobile && s.pin === pin
    );

    if (!found) {
      setError("मोबाइल नंबर या PIN गलत है। कृपया डॉक्टर से जांचें।");
      return;
    }
    if (!found.isActive) {
      setError("आपका स्टाफ अकाउंट अभी अस्थायी रूप से रोका गया है।");
      return;
    }

    setStaffId(found.id);
    setMobile("");
    setPin("");
  };

  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-6">
      <div className="glass-card-strong animate-modal-pop w-full max-w-sm rounded-3xl p-6">
        <div className="flex flex-col items-center text-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-teal-800 to-emerald-700 text-emerald-100 shadow-md">
            <Stethoscope className="h-5 w-5" />
          </span>
          <h1 className="mt-3 text-lg font-extrabold text-slate-900">
            {clinic.clinicName}
          </h1>
          <p className="text-xs font-semibold text-teal-800">
            स्टाफ लॉगिन (Auto-Role Routing)
          </p>
        </div>

        <form onSubmit={handleLogin} className="mt-5 space-y-3">
          <div>
            <label className="mb-1 flex items-center gap-1 text-xs font-bold text-slate-700">
              <Phone className="h-3.5 w-3.5 text-teal-700" />
              <span>मोबाइल नंबर</span>
            </label>
            <input
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={mobile}
              onChange={(e) =>
                setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))
              }
              placeholder="10-अंक मोबाइल नंबर"
              required
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm font-bold"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1 text-xs font-bold text-slate-700">
              <KeyRound className="h-3.5 w-3.5 text-teal-700" />
              <span>4-अंकों का Staff PIN</span>
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={(e) =>
                setPin(e.target.value.replace(/\D/g, "").slice(0, 4))
              }
              placeholder="••••"
              required
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-base font-bold tracking-widest"
            />
          </div>

          {error && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="tactile-surface w-full rounded-2xl bg-gradient-to-r from-teal-800 to-emerald-700 py-3 text-sm font-extrabold text-white shadow-md"
          >
            लॉगिन करें (Login)
          </button>
        </form>
      </div>
    </div>
  );
}
