"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Building2,
  ExternalLink,
  KeyRound,
  LogOut,
  Plus,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import {
  createClinic,
  updateClinicAdminPin,
  updateClinicMode,
  updateClinicSubscription,
  updateStaffPin,
} from "@/lib/clinic-service";
import {
  ClinicMode,
  ClinicRecord,
  ClinicStaff,
  SubscriptionStatus,
  SuperAdminSnapshot,
} from "@/lib/types";

interface SuperAdminDashboardProps {
  snapshot: SuperAdminSnapshot;
  onLogout: () => void;
}

export function SuperAdminDashboard({
  snapshot,
  onLogout,
}: SuperAdminDashboardProps) {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [supportClinic, setSupportClinic] = useState<ClinicRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Create Clinic Form State
  const [newClinicName, setNewClinicName] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [newDoctorName, setNewDoctorName] = useState("");
  const [newDegree, setNewDegree] = useState("B.H.M.S.");
  const [newMode, setNewMode] = useState<ClinicMode>("solo");
  const [newSubStatus, setNewSubStatus] = useState<SubscriptionStatus>("trial");
  const [newPin, setNewPin] = useState("1234");

  // Remote Support PIN State
  const [resetDoctorPin, setResetDoctorPin] = useState("");
  const [staffPinEdits, setStaffPinEdits] = useState<Record<string, string>>({});

  const notify = (type: "success" | "error", text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 3200);
  };

  const handleNameChange = (val: string) => {
    setNewClinicName(val);
    if (!newSlug || newSlug === slugify(newClinicName)) {
      setNewSlug(slugify(val));
    }
  };

  const handleCreateClinic = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const created = await createClinic({
        slug: newSlug,
        clinicName: newClinicName,
        doctorName: newDoctorName,
        doctorDegree: newDegree,
        mode: newMode,
        subscriptionStatus: newSubStatus,
        adminPin: newPin,
      });
      setShowCreateModal(false);
      setNewClinicName("");
      setNewSlug("");
      setNewDoctorName("");
      setNewPin("1234");
      notify(
        "success",
        `नया क्लिनिक '${created.clinicName}' (/${created.slug}) बन गया!`
      );
    } catch (err) {
      notify("error", (err as Error).message || "क्लिनिक बनाने में समस्या आई।");
    } finally {
      setBusy(false);
    }
  };

  const handleModeToggle = async (clinic: ClinicRecord) => {
    const nextMode: ClinicMode = clinic.mode === "solo" ? "full" : "solo";
    setBusy(true);
    try {
      await updateClinicMode(clinic.id, nextMode);
      notify(
        "success",
        `${clinic.clinicName} अब ${
          nextMode === "full" ? "Full Clinic OS Mode" : "Solo Mode"
        } पर है।`
      );
    } catch (err) {
      notify("error", (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleSubscriptionChange = async (
    clinic: ClinicRecord,
    status: SubscriptionStatus
  ) => {
    setBusy(true);
    try {
      await updateClinicSubscription(clinic.id, status);
      notify("success", `${clinic.clinicName} का स्टेटस '${status}' सेट हुआ।`);
    } catch (err) {
      notify("error", (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleRemoteDoctorPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supportClinic) return;
    setBusy(true);
    try {
      await updateClinicAdminPin(supportClinic.id, resetDoctorPin);
      setSupportClinic({ ...supportClinic, adminPin: resetDoctorPin });
      setResetDoctorPin("");
      notify("success", `${supportClinic.clinicName} का Doctor PIN अपडेट हुआ।`);
    } catch (err) {
      notify("error", (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleRemoteStaffPin = async (member: ClinicStaff) => {
    const nextPin = staffPinEdits[member.id] ?? "";
    setBusy(true);
    try {
      await updateStaffPin(member.id, nextPin);
      setStaffPinEdits((prev) => ({ ...prev, [member.id]: "" }));
      notify("success", `${member.name} का Staff PIN अपडेट हो गया।`);
    } catch (err) {
      notify("error", (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const soloCount = snapshot.clinics.filter((c) => c.mode === "solo").length;
  const fullCount = snapshot.clinics.filter((c) => c.mode === "full").length;
  const activeCount = snapshot.clinics.filter(
    (c) => c.subscriptionStatus === "active"
  ).length;

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Master Header */}
      <header className="shrink-0 border-b border-teal-950/20 bg-gradient-to-r from-[#0C3531] via-[#0F3F3A] to-[#114842] text-white shadow-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-400/20 text-emerald-300 ring-1 ring-emerald-300/40">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-base font-extrabold sm:text-lg">
                Clinic OS — Super Admin Master Control
              </h1>
              <p className="text-[11px] font-medium text-emerald-100/75">
                Multi-Tenant SaaS • {snapshot.clinics.length} Clinics •{" "}
                {snapshot.mode === "local-demo" ? "Demo Mode" : "Supabase Live"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="tactile-surface inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-extrabold text-slate-950 shadow-sm hover:bg-emerald-400"
            >
              <Plus className="h-4 w-4" />
              <span>नया क्लिनिक जोड़ें</span>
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

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-4 p-4">
        {toast && (
          <div
            className={`animate-soft-enter rounded-2xl border px-4 py-2.5 text-xs font-extrabold backdrop-blur-md ${
              toast.type === "success"
                ? "border-emerald-300 bg-emerald-50/90 text-emerald-950"
                : "border-rose-300 bg-rose-50/90 text-rose-900"
            }`}
          >
            {toast.text}
          </div>
        )}

        {/* Summary KPI Strip */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="glass-card tactile-surface rounded-2xl p-3.5">
            <p className="text-[11px] font-bold text-teal-900/70">कुल क्लिनिक</p>
            <p className="mt-1 font-mono text-2xl font-extrabold text-slate-900">
              {snapshot.clinics.length}
            </p>
          </div>
          <div className="glass-card tactile-surface rounded-2xl p-3.5">
            <p className="text-[11px] font-bold text-teal-900/70">Solo Mode</p>
            <p className="mt-1 font-mono text-2xl font-extrabold text-teal-800">
              {soloCount}
            </p>
          </div>
          <div className="glass-card tactile-surface rounded-2xl p-3.5">
            <p className="text-[11px] font-bold text-teal-900/70">
              Full Clinic OS Mode
            </p>
            <p className="mt-1 font-mono text-2xl font-extrabold text-emerald-700">
              {fullCount}
            </p>
          </div>
          <div className="glass-card tactile-surface rounded-2xl p-3.5">
            <p className="text-[11px] font-bold text-teal-900/70">
              Active Subscriptions
            </p>
            <p className="mt-1 font-mono text-2xl font-extrabold text-slate-900">
              {activeCount}
            </p>
          </div>
        </section>

        {/* Clinics Grid */}
        <section className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {snapshot.clinics.map((clinic) => {
            const staffCount = snapshot.staff.filter(
              (s) => s.clinicId === clinic.id
            ).length;
            return (
              <div
                key={clinic.id}
                className="glass-card-strong animate-soft-enter flex flex-col justify-between gap-3 rounded-3xl p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h2 className="truncate text-base font-extrabold text-slate-900">
                        {clinic.clinicName}
                      </h2>
                      <span className="rounded-full bg-slate-900/5 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                        /{clinic.slug}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-bold text-teal-800">
                      {clinic.doctorName}
                      {clinic.doctorDegree ? ` (${clinic.doctorDegree})` : ""}
                    </p>
                  </div>

                  {/* Per-Clinic Mode Toggle */}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleModeToggle(clinic)}
                    className={`tactile-surface shrink-0 rounded-full px-3 py-1.5 text-xs font-extrabold shadow-xs ${
                      clinic.mode === "full"
                        ? "bg-gradient-to-r from-teal-800 to-emerald-700 text-white"
                        : "border border-teal-300 bg-teal-50 text-teal-900"
                    }`}
                  >
                    {clinic.mode === "full" ? "Full OS Mode" : "Solo Mode"}
                  </button>
                </div>

                {/* Subscription Switcher */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white/70 px-3 py-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600">
                    <Sparkles className="h-3.5 w-3.5 text-teal-700" />
                    सब्सक्रिप्शन:
                  </span>
                  <div className="flex items-center gap-1">
                    {(["trial", "active", "expired"] as SubscriptionStatus[]).map(
                      (st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={busy}
                          onClick={() => handleSubscriptionChange(clinic, st)}
                          className={`tactile-surface rounded-lg px-2.5 py-1 text-[11px] font-extrabold capitalize transition ${
                            clinic.subscriptionStatus === st
                              ? st === "active"
                                ? "bg-emerald-600 text-white"
                                : st === "trial"
                                  ? "bg-amber-500 text-white"
                                  : "bg-rose-600 text-white"
                              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                          }`}
                        >
                          {st}
                        </button>
                      )
                    )}
                  </div>
                </div>

                {/* Quick Portals & Remote Support */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-teal-900/10 pt-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Link
                      href={clinic.slug === "dr-kanaujia" ? "/" : `/${clinic.slug}`}
                      className="tactile-surface inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-extrabold text-slate-800 hover:bg-slate-50"
                    >
                      <span>Patient</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                    <Link
                      href={`/${clinic.slug}/admin`}
                      className="tactile-surface inline-flex items-center gap-1 rounded-xl border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-[11px] font-extrabold text-teal-900 hover:bg-teal-100"
                    >
                      <span>Doctor Admin</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                    {clinic.mode === "full" && (
                      <Link
                        href={`/${clinic.slug}/staff`}
                        className="tactile-surface inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-extrabold text-emerald-900 hover:bg-emerald-100"
                      >
                        <Users className="h-3 w-3" />
                        <span>Staff ({staffCount})</span>
                      </Link>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSupportClinic(clinic);
                      setResetDoctorPin(clinic.adminPin);
                    }}
                    className="tactile-surface inline-flex items-center gap-1 rounded-xl bg-slate-900 px-2.5 py-1.5 text-[11px] font-extrabold text-white hover:bg-slate-800"
                  >
                    <KeyRound className="h-3 w-3 text-emerald-300" />
                    <span>Support / PIN</span>
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      </main>

      {/* Create Clinic Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-card-strong animate-modal-pop w-full max-w-md rounded-3xl p-5">
            <div className="flex items-center justify-between border-b border-teal-900/10 pb-3">
              <div className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-teal-700" />
                <h2 className="text-base font-extrabold text-slate-900">
                  नया क्लिनिक जोड़ें (Onboard Clinic)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="tactile-surface rounded-xl p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateClinic} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  क्लिनिक का नाम (Clinic Name)
                </label>
                <input
                  type="text"
                  value={newClinicName}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="जैसे: Sharma Homeopathic Clinic"
                  required
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  URL स्लग (Unique Slug)
                </label>
                <input
                  type="text"
                  value={newSlug}
                  onChange={(e) => setNewSlug(slugify(e.target.value))}
                  placeholder="sharma-clinic"
                  required
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm font-semibold focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    डॉक्टर का नाम
                  </label>
                  <input
                    type="text"
                    value={newDoctorName}
                    onChange={(e) => setNewDoctorName(e.target.value)}
                    placeholder="Dr. A. K. Sharma"
                    required
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    डिग्री
                  </label>
                  <input
                    type="text"
                    value={newDegree}
                    onChange={(e) => setNewDegree(e.target.value)}
                    placeholder="B.H.M.S."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    मोड (Mode)
                  </label>
                  <select
                    value={newMode}
                    onChange={(e) => setNewMode(e.target.value as ClinicMode)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold focus:border-teal-700 focus:outline-none"
                  >
                    <option value="solo">Solo Mode</option>
                    <option value="full">Full Clinic OS</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    प्लान स्टेटस
                  </label>
                  <select
                    value={newSubStatus}
                    onChange={(e) =>
                      setNewSubStatus(e.target.value as SubscriptionStatus)
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold focus:border-teal-700 focus:outline-none"
                  >
                    <option value="trial">Trial</option>
                    <option value="active">Active</option>
                    <option value="expired">Expired</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Doctor PIN
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={newPin}
                    onChange={(e) =>
                      setNewPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                    }
                    required
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm font-bold tracking-widest focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="tactile-surface w-full rounded-2xl bg-gradient-to-r from-teal-800 to-emerald-700 py-3 text-xs font-extrabold text-white shadow-md hover:from-teal-900 hover:to-emerald-800 disabled:opacity-50"
              >
                {busy ? "बन रहा है..." : "क्लिनिक बनाएं (Create Clinic)"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Remote Support Modal */}
      {supportClinic && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-card-strong animate-modal-pop max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-teal-900/10 pb-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Remote Support — {supportClinic.clinicName}
                </h2>
                <p className="text-xs text-slate-500">
                  /{supportClinic.slug} • Doctor PIN: {supportClinic.adminPin}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSupportClinic(null)}
                className="tactile-surface rounded-xl p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleRemoteDoctorPin} className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">
                Doctor Admin PIN रीसेट करें
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={resetDoctorPin}
                  onChange={(e) =>
                    setResetDoctorPin(
                      e.target.value.replace(/\D/g, "").slice(0, 4)
                    )
                  }
                  placeholder="4-अंक PIN"
                  required
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm font-bold tracking-widest"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="tactile-surface rounded-xl bg-teal-800 px-4 py-2 text-xs font-extrabold text-white"
                >
                  सेव करें
                </button>
              </div>
            </form>

            <div className="space-y-2 border-t border-teal-900/10 pt-3">
              <h3 className="text-xs font-extrabold text-slate-800">
                Staff PINs ({supportClinic.slug})
              </h3>
              {snapshot.staff.filter((s) => s.clinicId === supportClinic.id)
                .length === 0 ? (
                <p className="text-xs text-slate-400">कोई स्टाफ पंजीकृत नहीं है।</p>
              ) : (
                <ul className="space-y-2">
                  {snapshot.staff
                    .filter((s) => s.clinicId === supportClinic.id)
                    .map((member) => (
                      <li
                        key={member.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white/80 p-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-extrabold text-slate-900">
                            {member.name} ({member.role})
                          </p>
                          <p className="font-mono text-[11px] text-slate-500">
                            {member.mobileNumber} • PIN: {member.pin}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={4}
                            value={staffPinEdits[member.id] ?? ""}
                            onChange={(e) =>
                              setStaffPinEdits((prev) => ({
                                ...prev,
                                [member.id]: e.target.value
                                  .replace(/\D/g, "")
                                  .slice(0, 4),
                              }))
                            }
                            placeholder="PIN"
                            className="w-16 rounded-lg border border-slate-200 px-2 py-1 font-mono text-xs font-bold"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleRemoteStaffPin(member)}
                            className="tactile-surface rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white"
                          >
                            Reset
                          </button>
                        </div>
                      </li>
                    ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function slugify(val: string): string {
  return val
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
