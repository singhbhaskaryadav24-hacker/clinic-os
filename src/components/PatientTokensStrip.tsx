"use client";

import { useMemo, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { LiveCountdown } from "@/components/LiveCountdown";
import { deleteClinicToken } from "@/lib/clinic-service";
import {
  DerivedQueueState,
  getHoldExpiresAt,
  getPatientTokenMetrics,
} from "@/lib/queue-math";
import { formatTokenNumber, formatWaitDuration } from "@/lib/time";
import { ClinicToken } from "@/lib/types";

interface PatientTokensStripProps {
  clinicId: string;
  tokens: ClinicToken[];
  derived: DerivedQueueState;
  onCleared: (tokenId: string) => void;
}

export function PatientTokensStrip({
  clinicId,
  tokens,
  derived,
  onCleared,
}: PatientTokensStripProps) {
  if (tokens.length === 0) return null;

  return (
    <section aria-label="आपके टोकन" className="space-y-2">
      {tokens.map((token) => (
        <PatientTokenRow
          key={token.id}
          clinicId={clinicId}
          token={token}
          derived={derived}
          onCleared={() => onCleared(token.id)}
        />
      ))}
    </section>
  );
}

function PatientTokenRow({
  clinicId,
  token,
  derived,
  onCleared,
}: {
  clinicId: string;
  token: ClinicToken;
  derived: DerivedQueueState;
  onCleared: () => void;
}) {
  const metrics = useMemo(
    () => getPatientTokenMetrics(token, derived),
    [token, derived]
  );
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const cancelLockRef = useRef(false);

  const isCabin = token.status === "in_cabin";
  const isHold = token.status === "hold";
  const isMissed = token.status === "missed";
  const expiresAt = getHoldExpiresAt(token.holdStartedAt);

  const handleCancel = async () => {
    if (cancelLockRef.current) return;
    cancelLockRef.current = true;
    setCancelling(true);
    try {
      await deleteClinicToken(clinicId, token.id);
      onCleared();
    } catch {
      cancelLockRef.current = false;
      setCancelling(false);
      setConfirmCancel(false);
    }
  };

  return (
    <div
      className={`glass-card-strong animate-soft-enter flex items-center justify-between gap-3 rounded-2xl border-2 px-3.5 py-2.5 ${
        isCabin
          ? "animate-open-glow border-emerald-500/80 bg-emerald-50/85"
          : isHold || isMissed
            ? "border-rose-400/80 bg-rose-50/85"
            : "border-teal-800/35"
      }`}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span
          className={`inline-flex h-11 min-w-[3.25rem] shrink-0 items-center justify-center rounded-xl px-2 font-mono text-lg font-extrabold tabular-nums shadow-xs ${
            isCabin
              ? "bg-gradient-to-br from-emerald-600 to-teal-700 text-white"
              : isHold || isMissed
                ? "bg-gradient-to-br from-rose-600 to-rose-700 text-white"
                : "bg-gradient-to-br from-slate-900 to-teal-900 text-emerald-100"
          }`}
        >
          {formatTokenNumber(token.tokenNumber)}
        </span>

        <div className="min-w-0">
          <p className="truncate text-sm font-extrabold text-slate-900">
            {token.patientName}
          </p>
          {isCabin ? (
            <p className="text-xs font-extrabold text-emerald-800">
              केबिन में — अभी आपकी बारी है!
            </p>
          ) : isHold ? (
            <p className="text-xs font-bold text-rose-800">
              होल्ड पर •{" "}
              <LiveCountdown expiresAt={expiresAt} className="font-extrabold" />{" "}
              में कट जाएगा
            </p>
          ) : isMissed ? (
            <p className="text-xs font-bold text-rose-800">
              नंबर छूट गया — काउंटर पर संपर्क करें
            </p>
          ) : (
            <p className="text-xs font-semibold text-slate-600">
              {metrics.waitingPosition === 1
                ? "अगला नंबर आपका है • "
                : `कतार में #${metrics.waitingPosition} • `}
              अनुमानित इंतज़ार: {formatWaitDuration(metrics.estimatedWaitMinutes)}
            </p>
          )}
        </div>
      </div>

      <div className="shrink-0">
        {!confirmCancel ? (
          <button
            type="button"
            onClick={() => setConfirmCancel(true)}
            title="टोकन रद्द करें"
            className="tactile-surface inline-flex items-center gap-1 rounded-xl border border-rose-200/80 bg-white/85 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">रद्द करें</span>
          </button>
        ) : (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={cancelling}
              onClick={handleCancel}
              className="tactile-surface rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-bold text-white disabled:opacity-50"
            >
              {cancelling ? "..." : "हाँ"}
            </button>
            <button
              type="button"
              disabled={cancelling}
              onClick={() => setConfirmCancel(false)}
              className="tactile-surface rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-700"
            >
              नहीं
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
