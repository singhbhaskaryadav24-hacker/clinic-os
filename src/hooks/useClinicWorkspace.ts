"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  subscribeToClinicWorkspace,
  sweepExpiredHoldsClinic,
} from "@/lib/clinic-service";
import {
  deriveQueueState,
  DerivedQueueState,
  getHoldExpiresAt,
} from "@/lib/queue-math";
import { ClinicWorkspaceSnapshot } from "@/lib/types";

export interface UseClinicWorkspaceReturn {
  snapshot: ClinicWorkspaceSnapshot;
  derived: DerivedQueueState;
  nowMs: number;
}

const INITIAL_WORKSPACE: ClinicWorkspaceSnapshot = {
  clinic: null,
  tokens: [],
  staff: [],
  attendance: [],
  payroll: [],
  mode: "supabase",
  synced: false,
  notFound: false,
  error: null,
};

export function useClinicWorkspace(slug: string): UseClinicWorkspaceReturn {
  const [snapshot, setSnapshot] =
    useState<ClinicWorkspaceSnapshot>(INITIAL_WORKSPACE);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const sweepingRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    sweepingRef.current.clear();
    const unsubscribe = subscribeToClinicWorkspace(slug, (next) => {
      setSnapshot(next);
    });
    return unsubscribe;
  }, [slug]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 10_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const holdExpiries = snapshot.tokens
      .filter((t) => t.status === "hold" && t.holdStartedAt)
      .map((t) => getHoldExpiresAt(t.holdStartedAt));
    if (holdExpiries.length === 0) return;

    const earliestExpiry = Math.min(...holdExpiries);
    const delayMs = Math.max(0, earliestExpiry - Date.now() + 50);

    const timeout = window.setTimeout(() => {
      setNowMs(Date.now());
    }, delayMs);
    return () => window.clearTimeout(timeout);
  }, [snapshot.tokens]);

  const derived = useMemo(
    () => deriveQueueState(snapshot.tokens, nowMs),
    [snapshot.tokens, nowMs]
  );

  useEffect(() => {
    if (!snapshot.clinic) return;
    const toSweep = derived.expiredHoldIds.filter(
      (id) => !sweepingRef.current.has(id)
    );
    if (toSweep.length === 0) return;

    toSweep.forEach((id) => sweepingRef.current.add(id));
    sweepExpiredHoldsClinic(
      snapshot.clinic.id,
      snapshot.clinic.mode,
      toSweep
    ).catch(() => {
      toSweep.forEach((id) => sweepingRef.current.delete(id));
    });
  }, [snapshot.clinic, derived.expiredHoldIds]);

  return {
    snapshot,
    derived,
    nowMs,
  };
}
