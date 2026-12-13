import { CONSULTATION_MINUTES, HOLD_DURATION_MS } from "./constants";
import { getDaysInMonth } from "./time";
import {
  ClinicStaff,
  ClinicToken,
  StaffAttendance,
  StaffPayroll,
} from "./types";

export interface DerivedQueueState {
  inCabinToken: ClinicToken | null;
  waitingTokens: ClinicToken[];
  holdTokens: ClinicToken[];
  missedTokens: ClinicToken[];
  expiredHoldIds: string[];
  estimatedWaitMinutes: number;
  estimatedFreeTimestamp: number;
}

export interface PatientTokenMetrics {
  waitingPosition: number;
  patientsAheadCount: number;
  estimatedWaitMinutes: number;
}

export interface CalculatedStaffPayroll {
  staff: ClinicStaff;
  monthYear: string;
  presentDays: number;
  absentDays: number;
  deduction: number;
  netPayable: number;
  record: StaffPayroll | null;
}

export function getHoldExpiresAt(holdStartedAt: number | null): number {
  if (!holdStartedAt) return 0;
  return holdStartedAt + HOLD_DURATION_MS;
}

export function deriveQueueState(
  tokens: ClinicToken[],
  nowMs: number
): DerivedQueueState {
  const inCabinCandidates = tokens
    .filter((t) => t.status === "in_cabin")
    .sort((a, b) => a.queuePosition - b.queuePosition || a.tokenNumber - b.tokenNumber);

  const inCabinToken = inCabinCandidates[0] ?? null;

  const waitingTokens = tokens
    .filter((t) => t.status === "waiting")
    .sort((a, b) => a.queuePosition - b.queuePosition || a.tokenNumber - b.tokenNumber);

  const expiredHoldIds: string[] = [];
  const holdTokens = tokens
    .filter((t) => {
      if (t.status !== "hold") return false;
      const expiresAt = getHoldExpiresAt(t.holdStartedAt);
      if (expiresAt <= nowMs) {
        expiredHoldIds.push(t.id);
        return false;
      }
      return true;
    })
    .sort(
      (a, b) =>
        (a.holdStartedAt ?? Number.MAX_SAFE_INTEGER) -
        (b.holdStartedAt ?? Number.MAX_SAFE_INTEGER)
    );

  const missedTokens = tokens
    .filter((t) => t.status === "missed")
    .sort((a, b) => a.tokenNumber - b.tokenNumber);

  const estimatedWaitMinutes = waitingTokens.length * CONSULTATION_MINUTES;
  const estimatedFreeTimestamp = nowMs + estimatedWaitMinutes * 60_000;

  return {
    inCabinToken,
    waitingTokens,
    holdTokens,
    missedTokens,
    expiredHoldIds,
    estimatedWaitMinutes,
    estimatedFreeTimestamp,
  };
}

export function getPatientTokenMetrics(
  myToken: ClinicToken,
  derived: DerivedQueueState
): PatientTokenMetrics {
  if (
    myToken.status === "in_cabin" ||
    myToken.status === "hold" ||
    myToken.status === "missed"
  ) {
    return {
      waitingPosition: 0,
      patientsAheadCount: 0,
      estimatedWaitMinutes: 0,
    };
  }

  const indexInWaiting = derived.waitingTokens.findIndex(
    (t) => t.id === myToken.id
  );
  const waitingAheadCount = indexInWaiting >= 0 ? indexInWaiting : 0;

  return {
    waitingPosition: indexInWaiting >= 0 ? indexInWaiting + 1 : 0,
    patientsAheadCount: waitingAheadCount,
    estimatedWaitMinutes: waitingAheadCount * CONSULTATION_MINUTES,
  };
}

export function calculateStaffMonthlyPayroll(params: {
  staff: ClinicStaff;
  attendance: StaffAttendance[];
  payrollRecords: StaffPayroll[];
  monthYear: string;
}): CalculatedStaffPayroll {
  const { staff, attendance, payrollRecords, monthYear } = params;
  const monthRows = attendance.filter(
    (a) => a.staffId === staff.id && a.date.startsWith(`${monthYear}-`)
  );

  const presentDays = monthRows.filter((a) => a.status === "present").length;
  const absentDays = monthRows.filter((a) => a.status === "absent").length;

  const daysInMonth = Math.max(1, getDaysInMonth(monthYear));
  const perDaySalary = staff.monthlySalary / daysInMonth;
  const deduction = Math.round(absentDays * perDaySalary);
  const netPayable = Math.max(0, Math.round(staff.monthlySalary - deduction));

  const record =
    payrollRecords.find(
      (p) => p.staffId === staff.id && p.monthYear === monthYear
    ) ?? null;

  return {
    staff,
    monthYear,
    presentDays,
    absentDays,
    deduction,
    netPayable,
    record,
  };
}
