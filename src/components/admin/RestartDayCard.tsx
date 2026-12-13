"use client";

import { useState } from "react";
import { AlertTriangle, RefreshCw, X } from "lucide-react";
import { formatTokenNumber } from "@/lib/time";

interface RestartDayCardProps {
  nextTokenNumber: number;
  busy: boolean;
  compact?: boolean;
  onConfirmReset: () => Promise<void>;
}

export function RestartDayCard({
  nextTokenNumber,
  busy,
  compact = false,
  onConfirmReset,
}: RestartDayCardProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleConfirm = async () => {
    await onConfirmReset();
    setConfirmOpen(false);
  };

  return (
    <>
      <div
        className={`glass-card flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-teal-900/10 ${
          compact ? "px-3.5 py-2.5" : "px-4 py-3"
        }`}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-xs font-extrabold text-slate-900">
              नया दिन शुरू करें (Restart Day)
            </p>
            <span className="rounded-full bg-slate-900/5 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-600">
              अगला: {formatTokenNumber(nextTokenNumber)}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] font-medium text-slate-600">
            अगले दिन के लिए टोकन नंबर वापस 1 से शुरू करें
          </p>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => setConfirmOpen(true)}
          className="tactile-surface inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-rose-300/90 bg-rose-50/90 px-3.5 py-2 text-xs font-extrabold text-rose-800 shadow-2xs hover:bg-rose-100 disabled:opacity-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>नया दिन शुरू करें (Restart Day)</span>
        </button>
      </div>

      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="नया दिन शुरू करें पुष्टि"
        >
          <div className="glass-card-strong animate-modal-pop w-full max-w-sm rounded-3xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2 border-b border-teal-900/10 pb-3">
              <div className="flex items-center gap-2 text-rose-900">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                  <AlertTriangle className="h-5 w-5" />
                </span>
                <h3 className="text-sm font-extrabold text-slate-900">
                  नया दिन शुरू करें (Restart Day)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                aria-label="बंद करें"
                className="tactile-surface rounded-xl p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-xs font-bold leading-relaxed text-slate-700 sm:text-sm">
              क्या आप वाकई नया दिन शुरू करना चाहते हैं? आज की पुरानी लाइन साफ़ हो
              जाएगी और नया टोकन नंबर 1 से शुरू होगा।
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmOpen(false)}
                className="tactile-surface rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-extrabold text-slate-700 hover:bg-slate-50"
              >
                रद्द करें
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirm}
                className="tactile-surface inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-rose-700 disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{busy ? "रीसेट..." : "हाँ, शुरू करें"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
