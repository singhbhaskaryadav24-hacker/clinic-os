export function formatTokenNumber(tokenNumber: number): string {
  return `#${String(tokenNumber).padStart(2, "0")}`;
}

export function formatCountdown(msRemaining: number): string {
  const clamped = Math.max(0, Math.floor(msRemaining / 1000));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatWaitDuration(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  if (mins === 0) return "0 मिनट";
  if (mins < 60) return `${mins} मिनट`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  if (rem === 0) return `${hrs} घंटा`;
  return `${hrs} घंटा ${rem} मिनट`;
}

export function formatClockTime(epochMs: number): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(epochMs));
  } catch {
    return new Date(epochMs).toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
  }
}

export function getTodayDateKey(nowMs: number = Date.now()): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date(nowMs));
    const y = parts.find((p) => p.type === "year")?.value ?? "2026";
    const m = parts.find((p) => p.type === "month")?.value ?? "01";
    const d = parts.find((p) => p.type === "day")?.value ?? "01";
    return `${y}-${m}-${d}`;
  } catch {
    return new Date(nowMs).toISOString().slice(0, 10);
  }
}

export function getCurrentMonthKey(nowMs: number = Date.now()): string {
  return getTodayDateKey(nowMs).slice(0, 7);
}

export function getDaysInMonth(monthYear: string): number {
  const [yStr, mStr] = monthYear.split("-");
  const y = Number(yStr) || 2026;
  const m = Number(mStr) || 1;
  return new Date(y, m, 0).getDate();
}

export function formatCurrencyINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}
