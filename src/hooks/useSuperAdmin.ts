"use client";

import { useEffect, useState } from "react";
import { subscribeToSuperAdmin } from "@/lib/clinic-service";
import { SuperAdminSnapshot } from "@/lib/types";

const INITIAL_SUPER_SNAPSHOT: SuperAdminSnapshot = {
  clinics: [],
  staff: [],
  mode: "supabase",
  synced: false,
  error: null,
};

export function useSuperAdmin(): SuperAdminSnapshot {
  const [snapshot, setSnapshot] = useState<SuperAdminSnapshot>(
    INITIAL_SUPER_SNAPSHOT
  );

  useEffect(() => {
    const unsub = subscribeToSuperAdmin(setSnapshot);
    return unsub;
  }, []);

  return snapshot;
}
