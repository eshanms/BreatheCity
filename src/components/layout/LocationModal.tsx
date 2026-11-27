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
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#68748A]" />
            <input
              id="city-search-input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Indian or global city (e.g. Pune, Kochi, Tokyo)…"
              className="bc-input h-11 w-full rounded-2xl border border-[#DCEBFF] bg-[#EAF3FF]/50 pl-10 pr-4 text-sm text-[#11163F] placeholder:text-[#68748A] focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-[#24326B] dark:bg-[#192359]/60 dark:text-[#EAF3FF] dark:placeholder:text-[#C9DFFF]/60 dark:focus:border-[#C9DFFF] dark:focus:bg-[#11163F]"
            />
          </div>

          {searching && (
            <div className="mt-3 flex items-center gap-2 text-xs text-[#2563EB] dark:text-[#93C5FD]" role="status">
              <span className="inline-block h-1.5 w-6 animate-airflow rounded-full bg-[#2563EB] dark:bg-[#93C5FD]" />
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
            <p className="text-xs font-medium text-[#68748A] dark:text-[#C9DFFF]/75">
              Search Results
            </p>
            {results.length === 0 ? (
              <p className="rounded-2xl border border-[#DCEBFF] px-4 py-3 text-sm text-[#68748A] dark:border-[#24326B] dark:text-[#C9DFFF]/75">
                No matching cities found for &ldquo;{query}&rdquo;.
              </p>
            ) : (
              <div className="divide-y divide-[#DCEBFF] rounded-2xl border border-[#DCEBFF] dark:divide-[#24326B] dark:border-[#24326B]">
                {results.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleChoose(item)}
                    className="flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[#EAF3FF]/60 focus-visible:outline-2 focus-visible:outline-[#11163F] dark:hover:bg-[#192359]/50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#11163F] dark:text-[#EAF3FF]">
                        {item.name}
                      </p>
                      <p className="truncate text-xs text-[#68748A] dark:text-[#C9DFFF]/75">
                        {[item.stateOrRegion, item.country].filter(Boolean).join(', ')}
                      </p>
                    </div>
                    <span className="font-mono text-xs text-[#68748A] shrink-0 dark:text-[#C9DFFF]/65">
                      {item.latitude.toFixed(2)}, {item.longitude.toFixed(2)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Current Location Detection */}
        <div className="rounded-2xl border border-[#DCEBFF] bg-[#EAF3FF]/65 p-4 dark:border-[#24326B] dark:bg-[#192359]/50">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-[#11163F] dark:text-[#EAF3FF]">
                Use device location
              </p>
              <p className="text-xs text-[#68748A] dark:text-[#C9DFFF]/75">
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
              className="bc-btn-primary inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full bg-[#11163F] px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#11163F] dark:bg-[#EAF3FF] dark:text-[#11163F]"
            >
              <LocateFixed className="h-4 w-4" />
              <span>{detectingGps ? 'Locating…' : 'Detect Location'}</span>
            </button>
          </div>
        </div>

        {/* India-first Quick Cities */}
        <div>
          <p className="mb-2.5 text-xs font-semibold tracking-wide text-[#68748A] uppercase dark:text-[#C9DFFF]/75">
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
                  className={`bc-tab flex min-h-[44px] items-center justify-between rounded-xl border px-3 py-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-[#11163F] ${
                    selected
                      ? 'border-[#11163F] bg-[#11163F] font-semibold text-white dark:border-[#EAF3FF] dark:bg-[#EAF3FF] dark:text-[#11163F]'
                      : 'border-[#DCEBFF] bg-white text-[#11163F] hover:border-[#93C5FD] hover:bg-[#EAF3FF]/70 dark:border-[#24326B] dark:bg-[#192359]/40 dark:text-[#EAF3FF] dark:hover:bg-[#192359]'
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
          <p className="mb-2.5 text-xs font-semibold tracking-wide text-[#68748A] uppercase dark:text-[#C9DFFF]/75">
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
                  className={`bc-tab flex min-h-[44px] items-center justify-center rounded-xl border px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-[#11163F] ${
                    selected
                      ? 'border-[#11163F] bg-[#11163F] font-semibold text-white dark:border-[#EAF3FF] dark:bg-[#EAF3FF] dark:text-[#11163F]'
                      : 'border-[#DCEBFF] bg-white text-[#11163F] hover:border-[#93C5FD] hover:bg-[#EAF3FF]/70 dark:border-[#24326B] dark:bg-[#192359]/40 dark:text-[#EAF3FF] dark:hover:bg-[#192359]'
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
