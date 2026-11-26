import React, { useEffect, useState } from 'react';
import { LocateFixed, Search } from 'lucide-react';
import type { LocationInfo } from '../../types/airQuality';
import { GLOBAL_BENCHMARK_CITIES, INDIA_MAJOR_CITIES } from '../../services/location/cities';
import { searchLocations } from '../../services/location/locationService';
import { ModalSheet } from '../ui/ModalSheet';

interface LocationModalProps {
  open: boolean;
  onClose: () => void;
  currentLocation: LocationInfo;
  onSelectLocation: (loc: LocationInfo) => void;
  onDetectGps: () => void;
  detectingGps: boolean;
  geoDeclined: boolean;
}

export const LocationModal: React.FC<LocationModalProps> = ({
  open,
  onClose,
  currentLocation,
  onSelectLocation,
  onDetectGps,
  detectingGps,
  geoDeclined,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LocationInfo[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearchError(null);
      setSearching(false);
      return;
    }

    let cancelled = false;
    const handle = setTimeout(async () => {
      setSearching(true);
      setSearchError(null);
      try {
        const found = await searchLocations(trimmed);
        if (!cancelled) {
          setResults(found);
        }
      } catch {
        if (!cancelled) {
          setSearchError('City search is temporarily unavailable. Pick a city below or try again.');
        }
      } finally {
        if (!cancelled) {
          setSearching(false);
        }
      }
    }, 320);

    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [query, open]);

  const handleChoose = (loc: LocationInfo) => {
    onSelectLocation(loc);
    setQuery('');
    onClose();
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title="Select City or Coordinates"
      subtitle="Search any city worldwide or use your current location."
    >
      <div className="space-y-5">
        {/* Search box */}
        <div>
          <label htmlFor="city-search-input" className="sr-only">
            Search city name
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="city-search-input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Indian or global city (e.g. Pune, Kochi, Tokyo)…"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-teal-400 dark:focus:bg-slate-900"
            />
          </div>

          {searching && (
            <div className="mt-3 flex items-center gap-2 text-xs text-teal-700 dark:text-teal-300" role="status">
              <span className="inline-block h-1.5 w-6 animate-airflow rounded-full bg-teal-600 dark:bg-teal-400" />
              <span>Searching atmospheric grid locations…</span>
            </div>
          )}

          {searchError && (
            <p className="mt-2 text-xs text-rose-600 dark:text-rose-400" role="alert">
              {searchError}
            </p>
          )}
        </div>

        {/* Search results */}
        {query.trim().length >= 2 && !searching && (
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Search Results
            </p>
            {results.length === 0 ? (
              <p className="rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
                No matching cities found for &ldquo;{query}&rdquo;.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {results.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleChoose(item)}
                    className="flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-teal-600 dark:hover:bg-slate-800/70"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {item.name}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {[item.stateOrRegion, item.country].filter(Boolean).join(', ')}
                      </p>
                    </div>
                    <span className="font-mono text-xs text-slate-400 shrink-0">
                      {item.latitude.toFixed(2)}, {item.longitude.toFixed(2)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Current Location Detection */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Use device location
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {geoDeclined
                  ? 'Browser permission was declined. Enable location in browser settings or pick a city below.'
                  : 'Used once on demand to load regional air quality for your coordinates.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onDetectGps();
                onClose();
              }}
              disabled={detectingGps}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-teal-800 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              <LocateFixed className="h-4 w-4" />
              <span>{detectingGps ? 'Locating…' : 'Detect Location'}</span>
            </button>
          </div>
        </div>

        {/* India-first Quick Cities */}
        <div>
          <p className="mb-2.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            Major Indian Cities
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {INDIA_MAJOR_CITIES.map((city) => {
              const selected = currentLocation.id === city.id;
              return (
                <button
                  key={city.id}
                  type="button"
                  onClick={() => handleChoose(city)}
                  className={`flex min-h-[44px] items-center justify-between rounded-xl border px-3 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-teal-600 ${
                    selected
                      ? 'border-teal-600 bg-teal-50 font-medium text-teal-800 dark:border-teal-400 dark:bg-teal-950/40 dark:text-teal-200'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="truncate">{city.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Global Benchmarks */}
        <div>
          <p className="mb-2.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            Global Benchmarks
          </p>
          <div className="grid grid-cols-3 gap-2">
            {GLOBAL_BENCHMARK_CITIES.map((city) => {
              const selected = currentLocation.id === city.id;
              return (
                <button
                  key={city.id}
                  type="button"
                  onClick={() => handleChoose(city)}
                  className={`flex min-h-[44px] items-center justify-center rounded-xl border px-3 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-teal-600 ${
                    selected
                      ? 'border-teal-600 bg-teal-50 font-medium text-teal-800 dark:border-teal-400 dark:bg-teal-950/40 dark:text-teal-200'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="truncate">{city.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </ModalSheet>
  );
};
