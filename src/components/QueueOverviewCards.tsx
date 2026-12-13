"use client";

import { DerivedQueueState } from "@/lib/queue-math";
import { formatTokenNumber, formatWaitDuration } from "@/lib/time";

interface QueueOverviewCardsProps {
  derived: DerivedQueueState;
}

export function QueueOverviewCards({ derived }: QueueOverviewCardsProps) {
  const { inCabinToken, waitingTokens, estimatedWaitMinutes } = derived;

  return (
    <section
      aria-label="लाइव कतार सारांश"
      className="grid grid-cols-3 gap-2.5"
    >
      {/* Current Token in Cabin */}
      <div
        data-tactile="true"
        className="glass-card tactile-surface rounded-2xl p-3"
      >
        <p className="text-[11px] font-bold text-teal-900/70">अभी केबिन में</p>
        {inCabinToken ? (
          <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-teal-800 transition-all duration-300 sm:text-3xl">
            {formatTokenNumber(inCabinToken.tokenNumber)}
          </p>
        ) : (
          <p className="mt-2 text-base font-extrabold text-teal-800 sm:text-lg">
            खाली है
          </p>
        )}
        <p className="mt-0.5 truncate text-[11px] font-medium text-slate-500">
          Current Token
        </p>
      </div>

      {/* Total Waiting */}
      <div
        data-tactile="true"
        className="glass-card tactile-surface rounded-2xl p-3"
      >
        <p className="text-[11px] font-bold text-teal-900/70">कुल वेटिंग</p>
        <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-slate-900 transition-all duration-300 sm:text-3xl">
          {waitingTokens.length}
        </p>
        <p className="mt-0.5 truncate text-[11px] font-medium text-slate-500">
          Total Waiting
        </p>
      </div>

      {/* Estimated Wait Time (30 mins per waiting patient) */}
      <div
        data-tactile="true"
        className="glass-card tactile-surface rounded-2xl p-3"
      >
        <p className="text-[11px] font-bold text-teal-900/70">
          अनुमानित प्रतीक्षा समय
        </p>
        <p className="mt-1.5 text-lg font-extrabold leading-tight tabular-nums text-slate-900 transition-all duration-300 sm:text-xl">
          {formatWaitDuration(estimatedWaitMinutes)}
        </p>
        <p className="mt-1 truncate text-[11px] font-medium text-slate-500">
          Estimated Wait Time
        </p>
      </div>
    </section>
  );
}
