"use client";

import { useEffect, useState } from "react";
import { formatCountdown } from "@/lib/time";

interface LiveCountdownProps {
  expiresAt: number;
  className?: string;
}

/**
 * Isolated 1-second countdown timer (MM:SS) so parent pages do not
 * re-render every second.
 */
export function LiveCountdown({ expiresAt, className = "" }: LiveCountdownProps) {
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    Math.max(0, expiresAt - Date.now())
  );

  useEffect(() => {
    const sync = () => setRemainingMs(Math.max(0, expiresAt - Date.now()));
    sync();
    const timer = window.setInterval(sync, 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt]);

  return (
    <span className={`font-mono tabular-nums ${className}`}>
      {formatCountdown(remainingMs)}
    </span>
  );
}
