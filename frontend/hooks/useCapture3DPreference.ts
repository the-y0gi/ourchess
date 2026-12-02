'use client';

import { useCallback, useSyncExternalStore } from 'react';

const CAPTURE_3D_STORAGE_KEY = 'our-chess-3d-capture';
const storeListeners = new Set<() => void>();

const emitStoreChange = () => {
  storeListeners.forEach((listener) => listener());
};

const readCapture3DPreference = (): boolean => {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(CAPTURE_3D_STORAGE_KEY) !== 'false';
  } catch {
    return true;
  }
};

const setCapture3DPreference = (enabled: boolean) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CAPTURE_3D_STORAGE_KEY, String(enabled));
  } catch {
    // Ignore storage quota or privacy mode errors
  }
  emitStoreChange();
};

const subscribeStore = (callback: () => void) => {
  storeListeners.add(callback);
  const handleStorage = (e: StorageEvent) => {
    if (e.key === CAPTURE_3D_STORAGE_KEY) callback();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage);
  }
  return () => {
    storeListeners.delete(callback);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorage);
    }
  };
};

const getSnapshot = () => readCapture3DPreference();
const getServerSnapshot = () => true;

/**
 * Shared persisted preference for the in-board 3D capture animation (default ON).
 */
export function useCapture3DPreference() {
  const is3DCaptureEnabled = useSyncExternalStore(subscribeStore, getSnapshot, getServerSnapshot);

  const toggle3DCapture = useCallback(() => {
    const next = !readCapture3DPreference();
    setCapture3DPreference(next);
    return next;
  }, []);

  return {
    is3DCaptureEnabled,
    toggle3DCapture,
  };
}
