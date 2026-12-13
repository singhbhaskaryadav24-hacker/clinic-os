"use client";

import { useRef, useState } from "react";
import { CheckCircle2, Lock } from "lucide-react";
import { bookClinicToken } from "@/lib/clinic-service";
import { CLINIC_CLOSED_MESSAGE, CONSULTATION_MINUTES } from "@/lib/constants";
import { formatTokenNumber } from "@/lib/time";
import { ClinicOpenStatus, ClinicToken, SubscriptionStatus } from "@/lib/types";

interface BookingFormProps {
  clinicId: string;
  isOpenStatus: ClinicOpenStatus;
  subscriptionStatus: SubscriptionStatus;
  hasExistingTokens: boolean;
  onBooked: (token: ClinicToken) => void;
}

export function BookingForm({
  clinicId,
  isOpenStatus,
  subscriptionStatus,
  hasExistingTokens,
  onBooked,
}: BookingFormProps) {
  const [patientName, setPatientName] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastBooked, setLastBooked] = useState<ClinicToken | null>(null);
  const submitLockRef = useRef(false);

  const canBook =
    subscriptionStatus !== "expired" && isOpenStatus !== "closed";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || !canBook || submitting) return;

    setErrorMsg(null);
    setLastBooked(null);

    const cleanName = patientName.trim();
    const cleanMobile = mobileNumber.replace(/\D/g, "");

    if (cleanName.length < 2) {
      setErrorMsg("कृपया मरीज़ का पूरा नाम दर्ज करें (कम से कम 2 अक्षर)।");
      return;
    }
    if (!/^\d{10}$/.test(cleanMobile)) {
      setErrorMsg("कृपया 10 अंकों का सही मोबाइल नंबर दर्ज करें।");
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    try {
      const token = await bookClinicToken({
        clinicId,
        patientName: cleanName,
        mobileNumber: cleanMobile,
      });
      setPatientName("");
      setMobileNumber("");
      setLastBooked(token);
      onBooked(token);
      window.setTimeout(() => {
        setLastBooked((curr) => (curr?.id === token.id ? null : curr));
      }, 4500);
    } catch (err) {
      setErrorMsg(
        (err as Error).message || "टोकन बुक करने में समस्या आई। पुनः प्रयास करें।"
      );
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  if (subscriptionStatus === "expired") {
    return (
      <section
        aria-label="सदस्यता समाप्त"
        className="glass-card-strong animate-closed-glow animate-soft-enter rounded-3xl border-2 border-rose-200/90 bg-rose-50/75 px-5 py-7 text-center"
      >
        <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-700 shadow-xs">
          <Lock className="h-5 w-5" />
        </div>
        <p className="mt-3 text-base font-extrabold text-rose-950">
          इस क्लिनिक की ऑनलाइन बुकिंग अभी अस्थायी रूप से रुकी हुई है।
        </p>
      </section>
    );
  }

  if (isOpenStatus === "closed") {
    return (
      <section
        aria-label="क्लिनिक बंद सूचना"
        className="glass-card-strong animate-closed-glow animate-soft-enter rounded-3xl border-2 border-rose-200/90 bg-rose-50/75 px-5 py-7 text-center"
      >
        <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-700 shadow-xs">
          <Lock className="h-5 w-5" />
        </div>
        <p className="mt-3 text-base font-extrabold text-rose-950">
          {CLINIC_CLOSED_MESSAGE}
        </p>
      </section>
    );
  }

  return (
    <section
      aria-label="टोकन बुकिंग फॉर्म"
      className="glass-card-strong rounded-3xl p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-extrabold text-slate-900">
          {hasExistingTokens
            ? "परिवार / अन्य मरीज़ का टोकन लगाएं"
            : "नया टोकन बुक करें"}
        </h2>
        <span className="rounded-full border border-emerald-200/90 bg-emerald-50/85 px-2.5 py-0.5 text-[11px] font-bold text-emerald-900">
          {CONSULTATION_MINUTES} मिनट / मरीज़
        </span>
      </div>

      {lastBooked && (
        <div className="animate-soft-enter mt-3 flex items-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-50/90 px-3 py-2.5 text-xs font-extrabold text-emerald-950">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
          <span>
            टोकन {formatTokenNumber(lastBooked.tokenNumber)} (
            {lastBooked.patientName}) बुक हो गया! ऊपर लाइव स्थिति देखें।
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-3 space-y-3">
        <div>
          <label
            htmlFor="patient-name"
            className="mb-1 block text-xs font-bold text-slate-700"
          >
            मरीज़ का नाम (Patient Name)
          </label>
          <input
            id="patient-name"
            type="text"
            value={patientName}
            disabled={submitting}
            onChange={(e) => setPatientName(e.target.value)}
            placeholder="जैसे: रमेश वर्मा"
            maxLength={50}
            required
            className="w-full rounded-xl border border-slate-200/90 bg-white/85 px-3.5 py-2.5 text-base font-semibold text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="patient-mobile"
            className="mb-1 block text-xs font-bold text-slate-700"
          >
            मोबाइल नंबर (Mobile Number)
          </label>
          <input
            id="patient-mobile"
            type="tel"
            inputMode="numeric"
            value={mobileNumber}
            disabled={submitting}
            onChange={(e) =>
              setMobileNumber(e.target.value.replace(/\D/g, "").slice(0, 10))
            }
            placeholder="10 अंकों का मोबाइल नंबर"
            maxLength={10}
            required
            className="w-full rounded-xl border border-slate-200/90 bg-white/85 px-3.5 py-2.5 font-mono text-base font-semibold tracking-wider text-slate-900 placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-400 focus:border-teal-700 focus:bg-white focus:outline-none"
          />
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-900">
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="tactile-surface w-full rounded-2xl bg-gradient-to-r from-teal-800 to-emerald-700 px-4 py-3.5 text-sm font-extrabold text-white shadow-md hover:from-teal-900 hover:to-emerald-800 disabled:cursor-not-allowed disabled:from-slate-400 disabled:to-slate-400 sm:text-base"
        >
          {submitting
            ? "टोकन बन रहा है..."
            : hasExistingTokens
              ? "+ एक और टोकन लगाएं (Book Another Token)"
              : "टोकन प्राप्त करें (Get Token)"}
        </button>
      </form>
    </section>
  );
}
