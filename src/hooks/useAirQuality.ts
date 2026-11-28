import { useCallback, useEffect, useRef, useState } from 'react';
import type { LocationInfo, NormalizedAirQualityData } from '../types/airQuality';
import { airQualityService } from '../services/air-quality/airQualityService';
import {
  detectCurrentLocation,
  hasGeolocationBeenDeclined,
  loadSelectedLocation,
  saveSelectedLocation,
} from '../services/location/locationService';

export interface ToastItem {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

/**
 * Manages active location state, air-quality fetches, GPS detection, and UI toast notifications.
 */
export function useAirQuality() {
  const [location, setLocation] = useState<LocationInfo>(() => loadSelectedLocation());
  const [data, setData] = useState<NormalizedAirQualityData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [detectingGps, setDetectingGps] = useState<boolean>(false);
  const [geoDeclined, setGeoDeclined] = useState<boolean>(() => hasGeolocationBeenDeclined());
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const requestSeqRef = useRef<number>(0);
  const toastTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const pushToast = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    const timer = setTimeout(() => {
      toastTimersRef.current.delete(id);
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
    toastTimersRef.current.set(id, timer);
  }, []);

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const fetchFor = useCallback(
    async (target: LocationInfo, bypassCache = false) => {
      // Monotonic sequence token prevents slower responses from overwriting a newer city selection
      const seq = ++requestSeqRef.current;

      if (bypassCache) {
        setRefreshing(true);
      } else {
        setLoading(true);
        // Never retain another city's air-quality data if the newly selected city fails to load
        setData((prev) => (prev && prev.location.id === target.id ? prev : null));
      }
      setError(null);

      try {
        const result = await airQualityService.getAirQuality(target, { bypassCache });
        // Drop stale resolution if another location fetch started while in flight
        if (seq !== requestSeqRef.current) return;
        setData(result);
        if (bypassCache) {
          pushToast(`Updated readings for ${target.name}.`, 'success');
        }
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        const msg = err instanceof Error ? err.message : 'Unable to fetch air quality data.';
        setError(msg);
        if (bypassCache) {
          pushToast(msg, 'error');
        }
      } finally {
        // Only the latest request may clear loading/refreshing flags
        if (seq === requestSeqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [pushToast]
  );

  useEffect(() => {
    void fetchFor(location, false);
  }, [location, fetchFor]);

  const selectLocation = useCallback(
    (next: LocationInfo) => {
      setLocation(next);
      saveSelectedLocation(next);
      pushToast(`Switched location to ${next.name}, ${next.country}.`, 'info');
    },
    [pushToast]
  );

  const requestCurrentLocation = useCallback(async () => {
    setDetectingGps(true);
    try {
      const outcome = await detectCurrentLocation();
      if (outcome.status === 'granted') {
        setGeoDeclined(false);
        setLocation(outcome.location);
        saveSelectedLocation(outcome.location);
        pushToast('Loaded air quality for your detected coordinates.', 'success');
      } else if (outcome.status === 'denied') {
        setGeoDeclined(true);
        pushToast(outcome.message, 'warning');
      } else {
        pushToast(outcome.message, 'warning');
      }
    } finally {
      setDetectingGps(false);
    }
  }, [pushToast]);

  const retry = useCallback(() => {
    void fetchFor(location, true);
  }, [fetchFor, location]);

  return {
    location,
    data,
    loading,
    refreshing,
    error,
    detectingGps,
    geoDeclined,
    toasts,
    dismissToast,
    pushToast,
    selectLocation,
    requestCurrentLocation,
    retry,
  };
}
