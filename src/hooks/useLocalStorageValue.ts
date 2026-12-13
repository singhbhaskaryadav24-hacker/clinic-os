"use client";

import { useCallback, useSyncExternalStore } from "react";

const LOCAL_EVENT = "kanaujia-local-storage-sync";

function subscribeToKey(key: string, callback: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === key) {
      callback();
    }
  };
  const onCustom = () => callback();

  window.addEventListener("storage", onStorage);
  window.addEventListener(LOCAL_EVENT, onCustom);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(LOCAL_EVENT, onCustom);
  };
}

export function setLocalStorageValue(key: string, value: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
    window.dispatchEvent(new CustomEvent(LOCAL_EVENT));
  } catch {
    // Ignore storage errors
  }
}

export function useLocalStorageValue(key: string): {
  value: string | null;
  hydrated: boolean;
  setValue: (next: string | null) => void;
} {
  const subscribe = useCallback(
    (onStoreChange: () => void) => subscribeToKey(key, onStoreChange),
    [key]
  );

  const getSnapshot = useCallback(() => {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }, [key]);

  const getServerSnapshot = useCallback(() => null, []);

  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );

  const value = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const setValue = useCallback(
    (next: string | null) => {
      setLocalStorageValue(key, next);
    },
    [key]
  );

  return { value, hydrated, setValue };
}
