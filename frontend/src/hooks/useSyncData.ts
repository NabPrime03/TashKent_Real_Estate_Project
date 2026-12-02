import { useCallback, useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';

interface UseSyncDataOptions {
  /** Periodic revalidation interval in ms while the screen is focused (default: 30s). */
  intervalMs?: number;
  /** Minimum gap in ms between automatic revalidations (default: 5s). */
  minGapMs?: number;
  /** Set false to pause syncing (e.g. missing route param). */
  enabled?: boolean;
}

/**
 * Revalidates screen data whenever the screen gains focus, on a periodic timer,
 * and when the app or browser tab returns to the foreground.
 */
export function useSyncData(
  loader: () => Promise<void> | void,
  options: UseSyncDataOptions = {}
) {
  const { intervalMs = 30_000, minGapMs = 5_000, enabled = true } = options;
  const lastSyncRef = useRef(0);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  const triggerSync = useCallback(
    (force = false) => {
      if (!enabled) return;
      const now = Date.now();
      if (!force && now - lastSyncRef.current < minGapMs) return;
      lastSyncRef.current = now;
      Promise.resolve(loaderRef.current()).catch(() => {
        // Screens handle their own error/loading states
      });
    },
    [enabled, minGapMs]
  );

  // Sync on initial mount & whenever screen regains navigation focus
  useFocusEffect(
    useCallback(() => {
      if (!enabled) return undefined;
      triggerSync(true);

      const timer = setInterval(() => {
        triggerSync(false);
      }, intervalMs);

      const appSub = AppState.addEventListener('change', (state) => {
        if (state === 'active') {
          triggerSync(false);
        }
      });

      const handleVisibility = () => {
        if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
          triggerSync(false);
        }
      };
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', handleVisibility);
      }

      return () => {
        clearInterval(timer);
        appSub.remove();
        if (Platform.OS === 'web' && typeof document !== 'undefined') {
          document.removeEventListener('visibilitychange', handleVisibility);
        }
      };
    }, [enabled, intervalMs, triggerSync])
  );

  useEffect(() => {
    lastSyncRef.current = 0;
  }, [enabled]);
}
