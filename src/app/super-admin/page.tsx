"use client";

import { PinLockScreen } from "@/components/admin/PinLockScreen";
import { SuperAdminDashboard } from "@/components/super-admin/SuperAdminDashboard";
import { useLocalStorageValue } from "@/hooks/useLocalStorageValue";
import { useSuperAdmin } from "@/hooks/useSuperAdmin";
import { LOCAL_STORAGE_KEYS, SUPER_ADMIN_PIN } from "@/lib/constants";

export default function SuperAdminPage() {
  const snapshot = useSuperAdmin();
  const {
    value: sessionValue,
    hydrated,
    setValue: setSessionValue,
  } = useLocalStorageValue(LOCAL_STORAGE_KEYS.SUPER_ADMIN_SESSION);

  if (!hydrated) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-sm font-bold text-teal-900/70">
        लोड हो रहा है...
      </div>
    );
  }

  if (sessionValue !== "authenticated") {
    return (
      <PinLockScreen
        title="Clinic OS Master"
        subtitle="Super Admin Platform Control"
        badgeLabel="Master PIN दर्ज करें"
        hintText={`डिफ़ॉल्ट Master PIN: ${SUPER_ADMIN_PIN}`}
        expectedPin={SUPER_ADMIN_PIN}
        synced={snapshot.synced}
        variant="super-admin"
        onUnlock={() => setSessionValue("authenticated")}
      />
    );
  }

  return (
    <SuperAdminDashboard
      snapshot={snapshot}
      onLogout={() => setSessionValue(null)}
    />
  );
}
