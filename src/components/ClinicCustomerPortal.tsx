"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";
import { BookingForm } from "@/components/BookingForm";
import { ClinicFooter } from "@/components/ClinicFooter";
import { ClinicHeader } from "@/components/ClinicHeader";
import { ClinicInfoCard } from "@/components/ClinicInfoCard";
import { PatientTokensStrip } from "@/components/PatientTokensStrip";
import { QueueOverviewCards } from "@/components/QueueOverviewCards";
import { useClinicWorkspace } from "@/hooks/useClinicWorkspace";
import { useLocalStorageValue } from "@/hooks/useLocalStorageValue";
import { LOCAL_STORAGE_KEYS } from "@/lib/constants";
import { getHoldExpiresAt } from "@/lib/queue-math";
import { formatTokenNumber } from "@/lib/time";
import { ClinicToken } from "@/lib/types";

function parseStoredTokenIds(rawList: string | null): string[] {
  if (!rawList) return [];
  try {
    const parsed = JSON.parse(rawList);
    if (!Array.isArray(parsed)) return [];
    const unique: string[] = [];
    for (const item of parsed) {
      if (typeof item === "string" && item && !unique.includes(item)) {
        unique.push(item);
      }
    }
    return unique;
  } catch {
    return [];
  }
}

export function ClinicCustomerPortal({ slug }: { slug: string }) {
  const { snapshot, derived, nowMs } = useClinicWorkspace(slug);
  const storageKey = `${LOCAL_STORAGE_KEYS.ACTIVE_TOKENS_PREFIX}${slug}`;

  const {
    value: storedTokenIdsRaw,
    hydrated,
    setValue: setStoredTokenIdsRaw,
  } = useLocalStorageValue(storageKey);

  const [dismissedCompletedIds, setDismissedCompletedIds] = useState<string[]>(
    []
  );

  const clinic = snapshot.clinic;

  useEffect(() => {
    if (!clinic) return;
    document.title = `${clinic.doctorName} | ${clinic.clinicName}`;
  }, [clinic]);

  const storedTokenIds = useMemo(
    () => parseStoredTokenIds(storedTokenIdsRaw),
    [storedTokenIdsRaw]
  );

  const persistTokenIds = useCallback(
    (nextIds: string[]) => {
      const unique = Array.from(new Set(nextIds));
      setStoredTokenIdsRaw(unique.length > 0 ? JSON.stringify(unique) : null);
    },
    [setStoredTokenIdsRaw]
  );

  const matchedTokens = useMemo<ClinicToken[]>(() => {
    if (storedTokenIds.length === 0) return [];
    const byId = new Map(snapshot.tokens.map((t) => [t.id, t]));
    return storedTokenIds
      .map((id) => byId.get(id))
      .filter((t): t is ClinicToken => Boolean(t));
  }, [snapshot.tokens, storedTokenIds]);

  const activeTokens = useMemo<ClinicToken[]>(() => {
    return matchedTokens
      .filter(
        (t) =>
          t.status === "waiting" ||
          t.status === "in_cabin" ||
          t.status === "missed" ||
          (t.status === "hold" && getHoldExpiresAt(t.holdStartedAt) > nowMs)
      )
      .sort(
        (a, b) =>
          a.queuePosition - b.queuePosition || a.tokenNumber - b.tokenNumber
      );
  }, [matchedTokens, nowMs]);

  const completedTokensToShow = useMemo<ClinicToken[]>(() => {
    return matchedTokens.filter(
      (t) =>
        t.status === "completed" && !dismissedCompletedIds.includes(t.id)
    );
  }, [matchedTokens, dismissedCompletedIds]);

  useEffect(() => {
    if (!hydrated || !snapshot.synced || !clinic || storedTokenIds.length === 0)
      return;

    const byId = new Map(snapshot.tokens.map((t) => [t.id, t]));
    const keptIds = storedTokenIds.filter((id) => {
      const t = byId.get(id);
      if (!t) return false;
      if (t.status === "hold" && getHoldExpiresAt(t.holdStartedAt) <= nowMs) {
        return clinic.mode === "full"; // Keep missed in Full mode until cleared
      }
      if (t.status === "completed" && dismissedCompletedIds.includes(t.id)) {
        return false;
      }
      return true;
    });

    if (keptIds.length !== storedTokenIds.length) {
      persistTokenIds(keptIds);
    }
  }, [
    hydrated,
    snapshot.synced,
    clinic,
    snapshot.tokens,
    storedTokenIds,
    nowMs,
    dismissedCompletedIds,
    persistTokenIds,
  ]);

  const handleBooked = (token: ClinicToken) => {
    setDismissedCompletedIds((prev) => prev.filter((id) => id !== token.id));
    if (!storedTokenIds.includes(token.id)) {
      persistTokenIds([...storedTokenIds, token.id]);
    }
  };

  const handleClearedToken = (tokenId: string) => {
    persistTokenIds(storedTokenIds.filter((id) => id !== tokenId));
  };

  const handleDismissCompleted = (tokenId: string) => {
    setDismissedCompletedIds((prev) =>
      prev.includes(tokenId) ? prev : [...prev, tokenId]
    );
    persistTokenIds(storedTokenIds.filter((id) => id !== tokenId));
  };

  if (snapshot.notFound) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
        <div className="glass-card-strong max-w-sm rounded-3xl p-6">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-600" />
          <h1 className="mt-3 text-lg font-extrabold text-slate-900">
            क्लिनिक नहीं मिला
          </h1>
          <p className="mt-1 text-xs font-medium text-slate-500">
            &ldquo;{slug}&rdquo; नाम का कोई क्लिनिक पंजीकृत नहीं है।
          </p>
          <Link
            href="/"
            className="tactile-surface mt-4 inline-flex rounded-xl bg-teal-800 px-4 py-2 text-xs font-extrabold text-white"
          >
            मुख्य क्लिनिक पर जाएं
          </Link>
        </div>
      </div>
    );
  }

  if (!clinic) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-sm font-bold text-teal-900/70">
        क्लिनिक लोड हो रहा है...
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col justify-between">
      <ClinicHeader clinic={clinic} synced={snapshot.synced} />

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center space-y-3 px-4 py-3.5">
        {snapshot.error && (
          <div className="glass-card rounded-xl border border-rose-300 bg-rose-50/90 px-3.5 py-2.5 text-xs font-bold text-rose-900">
            डेटाबेस सिंक त्रुटि: {snapshot.error}
          </div>
        )}

        {completedTokensToShow.map((doneToken) => (
          <div
            key={doneToken.id}
            className="glass-card animate-soft-enter flex items-center justify-between gap-2 rounded-2xl border border-emerald-300 bg-emerald-50/90 px-3.5 py-2.5 text-xs font-bold text-emerald-950"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
              <span>
                टोकन {formatTokenNumber(doneToken.tokenNumber)} (
                {doneToken.patientName}) की जांच पूरी हो गई है।
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleDismissCompleted(doneToken.id)}
              aria-label="बंद करें"
              className="tactile-surface rounded-lg p-1 text-emerald-800 hover:bg-emerald-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}

        {/* 1. Live Queue Overview (3 frosted glass cards) */}
        <QueueOverviewCards derived={derived} />

        {/* 2. Dynamic Clinic Info (Timings / Address / Maps when configured) */}
        <ClinicInfoCard clinic={clinic} />

        {/* 3. Device's Active Booked Tokens (Self + Family Members) */}
        <PatientTokensStrip
          clinicId={clinic.id}
          tokens={activeTokens}
          derived={derived}
          onCleared={handleClearedToken}
        />

        {/* 4. Conditional Booking Form */}
        {hydrated && (
          <BookingForm
            clinicId={clinic.id}
            isOpenStatus={clinic.isOpenStatus}
            subscriptionStatus={clinic.subscriptionStatus}
            hasExistingTokens={activeTokens.length > 0}
            onBooked={handleBooked}
          />
        )}
      </main>

      <ClinicFooter />
    </div>
  );
}
