import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Compass,
  Globe2,
  MapPin,
  RotateCcw,
  Search,
  Wind,
} from 'lucide-react';
import type { LocationInfo } from '../../types/airQuality';
import { GLOBAL_BENCHMARK_CITIES, INDIA_MAJOR_CITIES } from '../../services/location/cities';
import { airQualityService } from '../../services/air-quality/airQualityService';
import { searchLocations } from '../../services/location/locationService';
import { AirflowLoader } from '../../components/ui/AirflowLoader';
import { InfoTrigger } from '../../components/ui/InfoTrigger';
import { RevealSection } from '../../components/ui/RevealSection';
import {
  EXPLORE_GLOBE_LEGEND,
  buildCityComparisonSummary,
  canCompareCity,
  getComparableExploreAqi,
  toggleCompareSelection,
  upsertCityReading,
  type CityReading,
} from './exploreHelpers';

const ExploreEarthCanvas = lazy(() =>
  import('../../components/earth/ExploreEarthCanvas').then((m) => ({
    default: m.ExploreEarthCanvas,
  }))
);

interface ExploreViewProps {
  currentLocation: LocationInfo;
  onSwitchLocation: (loc: LocationInfo) => void;
  onOpenLearnTopic?: (slug?: string) => void;
}

const EXPLORE_PRESETS: LocationInfo[] = [
  ...INDIA_MAJOR_CITIES.slice(0, 8),
  ...GLOBAL_BENCHMARK_CITIES,
];

function formatShortStandard(standard: 'IN_NAQI' | 'US_AQI' | 'EU_EAQI'): string {
  if (standard === 'IN_NAQI') return 'IN NAQI Est.';
  if (standard === 'EU_EAQI') return 'EU AQI';
  return 'US AQI';
}

export const ExploreView: React.FC<ExploreViewProps> = ({
  currentLocation,
  onSwitchLocation,
  onOpenLearnTopic,
}) => {
  const [readings, setReadings] = useState<CityReading[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<LocationInfo[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [hasCompletedSearch, setHasCompletedSearch] = useState(false);
  const [searchRetryNonce, setSearchRetryNonce] = useState(0);
  const [compareIds, setCompareIds] = useState<string[]>(['in-delhi', 'in-bengaluru']);
  const [selectedCityId, setSelectedCityId] = useState<string>(currentLocation.id);
  const [viewMode, setViewMode] = useState<'india' | 'global'>('india');
  const [focusTrigger, setFocusTrigger] = useState<{
    lat: number;
    lon: number;
    distance: number;
    nonce: number;
  } | null>(null);
  const inflightInspectIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let active = true;
    const loadAll = async () => {
      setLoading(true);
      const uniqueList = EXPLORE_PRESETS.some((p) => p.id === currentLocation.id)
        ? EXPLORE_PRESETS
        : [currentLocation, ...EXPLORE_PRESETS];
      const res = await airQualityService.getBatchAirQuality(uniqueList);
      if (active) {
        setReadings(res);
        setSelectedCityId((prev) =>
          res.some((r) => r.location.id === prev) ? prev : currentLocation.id
        );
        setLoading(false);
      }
    };
    void loadAll();
    return () => {
      active = false;
    };
  }, [currentLocation]);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      setSearchError(null);
      setHasCompletedSearch(false);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearchError(null);
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const found = await searchLocations(trimmed);
        if (!cancelled) {
          setSearchResults(found);
          setSearchError(null);
          setHasCompletedSearch(true);
        }
      } catch (err) {
        if (!cancelled) {
          setSearchResults([]);
          setSearchError(
            err instanceof Error && err.message
              ? `${err.message}. Check your connection and retry.`
              : 'City search failed. Check your connection and retry.'
          );
          setHasCompletedSearch(true);
        }
      } finally {
        if (!cancelled) {
          setSearching(false);
        }
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, searchRetryNonce]);

  const handleInspectSearchCity = async (loc: LocationInfo) => {
    setSearchQuery('');
    setSearchResults([]);
    setSearchError(null);
    setHasCompletedSearch(false);

    setSelectedCityId(loc.id);
    setFocusTrigger({
      lat: loc.latitude,
      lon: loc.longitude,
      distance: 2.9,
      nonce: Date.now(),
    });

    const existing = readings.find((r) => r.location.id === loc.id);
    if (existing && existing.data !== null) {
      return;
    }

    if (inflightInspectIdsRef.current.has(loc.id)) {
      return;
    }

    inflightInspectIdsRef.current.add(loc.id);
    try {
      const data = await airQualityService.getAirQuality(loc);
      setReadings((prev) => upsertCityReading(prev, { location: loc, data }));
    } catch (err) {
      setReadings((prev) =>
        upsertCityReading(prev, {
          location: loc,
          data: null,
          error: err instanceof Error ? err.message : 'Telemetry unavailable',
        })
      );
    } finally {
      inflightInspectIdsRef.current.delete(loc.id);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searching || searchError || searchResults.length === 0) return;
    void handleInspectSearchCity(searchResults[0]);
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => toggleCompareSelection(prev, id, readings));
  };

  const selectedReading =
    readings.find((r) => r.location.id === selectedCityId) ?? readings[0] ?? null;

  const comparedItems = useMemo(
    () => readings.filter((r) => compareIds.includes(r.location.id)),
    [readings, compareIds]
  );

  const comparisonSummary = useMemo(() => {
    if (comparedItems.length !== 2) return null;
    return buildCityComparisonSummary(comparedItems[0], comparedItems[1]);
  }, [comparedItems]);

  const headToHeadMetrics = useMemo(() => {
    if (comparedItems.length !== 2) return [];
    const [a, b] = comparedItems;
    if (!a.data || !b.data) return [];

    return [
      {
        label: 'US AQI',
        unit: '',
        valA: a.data.availableIndices.US_AQI.value,
        valB: b.data.availableIndices.US_AQI.value,
        max: 300,
      },
      {
        label: 'PM2.5',
        unit: 'µg/m³',
        valA: a.data.pollutants.pm2_5.value,
        valB: b.data.pollutants.pm2_5.value,
        max: 200,
      },
      {
        label: 'PM10',
        unit: 'µg/m³',
        valA: a.data.pollutants.pm10.value,
        valB: b.data.pollutants.pm10.value,
        max: 300,
      },
      {
        label: 'Wind Speed',
        unit: 'km/h',
        valA: a.data.weather.windSpeedKmh,
        valB: b.data.weather.windSpeedKmh,
        max: 30,
      },
    ];
  }, [comparedItems]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[#68748A] dark:text-[#94A3B8]">
            Explore /{' '}
            <span className="font-semibold text-[#11163F] dark:text-[#F8FAFC]">Earth view</span>
          </p>
          <h1 className="bc-title-enter mt-1.5 font-display text-3xl font-extrabold tracking-tight text-[#11163F] dark:text-[#F8FAFC] sm:text-4xl">
            See how the air moves.
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#68748A] dark:text-[#CBD5E1]">
            Explore city conditions, compare places side by side, and inspect live modeled telemetry across India and global benchmarks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <InfoTrigger
            topicId="modeled-data"
            compact={false}
            label="Modeled vs Station Data"
            onOpenLearnTopic={onOpenLearnTopic}
          />
          <span className="bc-badge-enter inline-flex items-center gap-1.5 rounded-full border border-[#DCEBFF] bg-white px-3.5 py-1.5 text-xs font-medium text-[#68748A] dark:border-[#1E2A5E] dark:bg-[#11183D] dark:text-[#CBD5E1]">
            <Globe2 className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
            <span>{readings.length} live cities plotted</span>
          </span>
        </div>
      </div>

      {/* Search Bar */}
      <form onSubmit={handleSearchSubmit} className="relative flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <label htmlFor="explore-search-input" className="sr-only">
            Search a city or region to plot on the globe
          </label>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#68748A]" />
          <input
            id="explore-search-input"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search a city or region (e.g. Varanasi, Surat, Paris, Nairobi)…"
            className="bc-input h-12 w-full rounded-full border border-[#DCEBFF] bg-white pl-11 pr-4 text-sm text-[#11163F] shadow-[0_6px_18px_rgba(17,22,63,0.03)] placeholder:text-[#68748A]/70 focus:border-[#2563EB] focus:outline-none dark:border-[#1E2A5E] dark:bg-[#11183D] dark:text-[#F8FAFC] dark:placeholder:text-[#94A3B8]"
          />
        </div>
        <button
          type="submit"
          disabled={searchResults.length === 0}
          className="bc-btn-primary inline-flex min-h-[48px] shrink-0 items-center justify-center rounded-full bg-[#11163F] px-7 text-sm font-semibold text-white disabled:opacity-60 dark:bg-[#EAF3FF] dark:text-[#11163F]"
        >
          Search
        </button>

        {searchQuery.trim().length >= 2 &&
          (searching || searchError !== null || hasCompletedSearch) && (
            <div
              role="status"
              aria-live="polite"
              className="absolute left-0 right-0 top-14 z-30 rounded-2xl border border-[#DCEBFF] bg-white shadow-[0_14px_36px_rgba(17,22,63,0.08)] dark:border-[#1E2A5E] dark:bg-[#11183D]"
            >
              {searching ? (
                <p className="px-4 py-3 text-xs text-[#68748A] dark:text-[#94A3B8]">
                  Searching cities…
                </p>
              ) : searchError ? (
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
                  <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{searchError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSearchRetryNonce((n) => n + 1)}
                    className="bc-tab relative inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 font-semibold text-rose-800 hover:bg-rose-100 before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-[''] dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-200"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Retry</span>
                  </button>
                </div>
              ) : searchResults.length === 0 ? (
                <p className="px-4 py-3 text-xs text-[#68748A] dark:text-[#94A3B8]">
                  No cities found matching &ldquo;{searchQuery.trim()}&rdquo;. Check spelling or try a nearby major city.
                </p>
              ) : (
                <div className="divide-y divide-[#EAF3FF] dark:divide-[#1E2A5E]">
                  {searchResults.map((res) => (
                    <button
                      key={res.id}
                      type="button"
                      onClick={() => void handleInspectSearchCity(res)}
                      className="flex min-h-[44px] w-full items-center justify-between px-4 py-2.5 text-left text-sm transition-colors hover:bg-[#F4F8FF] dark:hover:bg-[#172152]"
                    >
                      <span>
                        <strong className="font-semibold text-[#11163F] dark:text-[#F8FAFC]">
                          {res.name}
                        </strong>{' '}
                        <span className="text-xs text-[#68748A] dark:text-[#94A3B8]">
                          {[res.stateOrRegion, res.country].filter(Boolean).join(', ')}
                        </span>
                      </span>
                      <span className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                        Plot &amp; Inspect
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
      </form>

      {/* Main Split Explorer */}
      <section
        aria-label="Interactive 3D Earth City Explorer"
        className="grid grid-cols-1 gap-6 lg:grid-cols-12"
      >
        {/* Left: Crisp White Interactive Earth Card (Zero backdrop-blur over WebGL) */}
        <div className="relative flex flex-col justify-between overflow-hidden rounded-[28px] border border-[#DCEBFF] bg-white shadow-[0_12px_36px_rgba(17,22,63,0.05)] dark:border-[#1E2A5E] dark:bg-[#11183D] lg:col-span-8">
          {/* Top-left floating focus controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setViewMode('india');
                  setFocusTrigger({ lat: 21.5, lon: 78.5, distance: 2.9, nonce: Date.now() });
                }}
                className={`bc-tab relative min-h-[36px] rounded-full px-4 text-xs font-semibold before:absolute before:-inset-y-1 before:inset-x-0 before:content-[''] ${
                  viewMode === 'india'
                    ? 'bg-[#11163F] text-white dark:bg-[#EAF3FF] dark:text-[#11163F]'
                    : 'border border-[#DCEBFF] bg-[#F8FBFF] text-[#68748A] hover:text-[#11163F] dark:border-[#1E2A5E] dark:bg-[#0D1536] dark:text-[#CBD5E1]'
                }`}
              >
                India
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode('global');
                  setFocusTrigger({ lat: 22, lon: 55, distance: 4.3, nonce: Date.now() });
                }}
                className={`bc-tab relative min-h-[36px] rounded-full px-4 text-xs font-semibold before:absolute before:-inset-y-1 before:inset-x-0 before:content-[''] ${
                  viewMode === 'global'
                    ? 'bg-[#11163F] text-white dark:bg-[#EAF3FF] dark:text-[#11163F]'
                    : 'border border-[#DCEBFF] bg-[#F8FBFF] text-[#68748A] hover:text-[#11163F] dark:border-[#1E2A5E] dark:bg-[#0D1536] dark:text-[#CBD5E1]'
                }`}
              >
                Global
              </button>
            </div>
            <span className="font-mono text-[11px] text-[#68748A] dark:text-[#94A3B8]">
              Drag to rotate · Scroll to zoom · Click dot
            </span>
          </div>

          {/* 3D Canvas Viewport */}
          <div className="h-[340px] w-full sm:h-[430px]">
            <Suspense
              fallback={
                <div className="flex h-full items-center justify-center text-xs text-[#68748A] dark:text-[#94A3B8]">
                  Initializing 3D Atmospheric Globe…
                </div>
              }
            >
              <ExploreEarthCanvas
                readings={readings}
                selectedCityId={selectedCityId}
                onSelectCity={setSelectedCityId}
                focusTrigger={focusTrigger}
              />
            </Suspense>
          </div>

          {/* Bottom-left View Label + Bottom-right Severity Legend */}
          <div className="flex flex-wrap items-end justify-between gap-3 border-t border-[#EAF3FF] px-5 py-4 dark:border-[#1E2A5E]">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#68748A] dark:text-[#94A3B8]">
                Atmospheric View · US AQI Scale
              </p>
              <p className="mt-0.5 text-sm font-bold text-[#11163F] dark:text-[#F8FAFC]">
                {viewMode === 'india' ? 'India / regional focus' : 'Global atmospheric view'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-[#68748A] dark:text-[#CBD5E1]">
              {EXPLORE_GLOBE_LEGEND.map((item) => (
                <span key={item.label} className="inline-flex items-center gap-1.5" title={`US AQI ${item.range}`}>
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: item.color }}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Selected City Inspector + Compare Cities Cards */}
        <div className="flex flex-col gap-5 lg:col-span-4">
          {/* Card 1: SELECTED CITY */}
          <div className="bc-card-hover rounded-[28px] border border-[#DCEBFF] bg-white p-6 shadow-[0_10px_30px_rgba(17,22,63,0.045)] dark:border-[#1E2A5E] dark:bg-[#11183D]">
            {loading && !selectedReading ? (
              <div className="flex items-center justify-center py-12 text-xs text-[#68748A] dark:text-[#94A3B8]">
                Fetching city telemetry…
              </div>
            ) : selectedReading ? (
              <div key={selectedReading.location.id} className="animate-view-enter space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#68748A] dark:text-[#94A3B8]">
                      Selected City
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-bold text-[#11163F] dark:text-[#F8FAFC]">
                      {selectedReading.location.name}
                    </h2>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#68748A] dark:text-[#94A3B8]">
                      <MapPin className="h-3 w-3 text-[#2563EB] dark:text-[#60A5FA]" />
                      <span>
                        {[selectedReading.location.stateOrRegion, selectedReading.location.country]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </p>
                  </div>

                  {selectedReading.data && (() => {
                    const compIdx = getComparableExploreAqi(selectedReading.data);
                    const accentHex = compIdx?.category?.accentHex ?? '#11163F';
                    return (
                      <span
                        className="bc-value-pop inline-flex shrink-0 items-center rounded-full border px-3 py-1 font-mono text-xs font-bold"
                        style={{
                          color: accentHex,
                          borderColor: `${compIdx?.category?.accentHex ?? '#DCEBFF'}40`,
                          backgroundColor: `${compIdx?.category?.accentHex ?? '#EAF3FF'}14`,
                        }}
                      >
                        {compIdx ? formatShortStandard(compIdx.standard) : 'US AQI'}{' '}
                        · {compIdx?.value !== null && compIdx?.value !== undefined ? Math.round(compIdx.value) : '—'}
                      </span>
                    );
                  })()}
                </div>

                {selectedReading.data ? (() => {
                  const compIdx = getComparableExploreAqi(selectedReading.data);
                  const compDom =
                    compIdx?.dominantPollutant !== undefined
                      ? compIdx.dominantPollutantLabel
                      : compIdx?.standard === selectedReading.data.primaryAqi.standard
                        ? selectedReading.data.dominantPollutantLabel
                        : null;
                  return (
                  <div className="divide-y divide-[#EAF3FF] border-t border-[#EAF3FF] text-xs dark:divide-[#1E2A5E] dark:border-[#1E2A5E]">
                    <div className="flex items-center justify-between py-2.5">
                      <span className="text-[#68748A] dark:text-[#94A3B8]">Air category</span>
                      <span
                        className="font-semibold"
                        style={{
                          color: compIdx?.category?.accentHex ?? '#11163F',
                        }}
                      >
                        {compIdx?.category?.label ?? 'Unavailable'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-2.5">
                      <span className="text-[#68748A] dark:text-[#94A3B8]">Dominant signal</span>
                      <span className="font-mono font-semibold text-[#11163F] dark:text-[#F8FAFC]">
                        {compDom ?? 'Dominant pollutant unavailable'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-2.5">
                      <span className="text-[#68748A] dark:text-[#94A3B8]">PM2.5 / PM10</span>
                      <span className="font-mono font-semibold text-[#11163F] dark:text-[#F8FAFC]">
                        {selectedReading.data.pollutants.pm2_5.value !== null
                          ? selectedReading.data.pollutants.pm2_5.value.toFixed(1)
                          : '—'}{' '}
                        /{' '}
                        {selectedReading.data.pollutants.pm10.value !== null
                          ? `${selectedReading.data.pollutants.pm10.value.toFixed(1)} µg/m³`
                          : '—'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-2.5">
                      <span className="text-[#68748A] dark:text-[#94A3B8]">Wind &amp; source</span>
                      <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#11163F] dark:text-[#F8FAFC]">
                        <Wind className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
                        {selectedReading.data.weather.windSpeedKmh !== null
                          ? `${selectedReading.data.weather.windSpeedKmh.toFixed(0)} km/h`
                          : '—'}{' '}
                        · {selectedReading.data.provenance.freshness}
                      </span>
                    </div>
                  </div>
                  );
                })() : (
                  <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-200">
                    {selectedReading.error ?? 'Telemetry temporarily unavailable for this city.'}
                  </div>
                )}

                <div className="flex flex-col gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onSwitchLocation(selectedReading.location)}
                    disabled={currentLocation.id === selectedReading.location.id}
                    className="bc-btn-primary group inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#11163F] px-5 text-xs font-semibold text-white disabled:opacity-55 dark:bg-[#EAF3FF] dark:text-[#11163F]"
                  >
                    <span>
                      {currentLocation.id === selectedReading.location.id
                        ? 'Active city dashboard'
                        : 'Open city dashboard'}
                    </span>
                    {currentLocation.id !== selectedReading.location.id && (
                      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleCompare(selectedReading.location.id)}
                    disabled={!canCompareCity(readings, selectedReading.location.id)}
                    className="bc-btn-secondary inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full border border-[#DCEBFF] bg-[#F8FBFF] px-4 text-xs font-semibold text-[#11163F] hover:border-[#2563EB] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#1E2A5E] dark:bg-[#0D1536] dark:text-[#F8FAFC]"
                  >
                    {compareIds.includes(selectedReading.location.id) && (
                      <Check className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
                    )}
                    <span>
                      {!selectedReading.data
                        ? 'Comparison unavailable'
                        : compareIds.includes(selectedReading.location.id)
                          ? 'Selected for comparison'
                          : 'Add to comparison'}
                    </span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center gap-2 py-10 text-center text-xs text-[#68748A] dark:text-[#94A3B8]">
                <Compass className="h-6 w-6 text-[#2563EB]" />
                <p>Select any plotted city dot on the globe to inspect its air quality.</p>
              </div>
            )}
          </div>

          {/* Card 2: Compare cities */}
          <div className="bc-card-hover rounded-[28px] border border-[#DCEBFF] bg-white p-6 shadow-[0_10px_30px_rgba(17,22,63,0.045)] dark:border-[#1E2A5E] dark:bg-[#11183D]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-[#11163F] dark:text-[#F8FAFC]">
                  Compare cities
                </h3>
                <p className="text-[11px] text-[#68748A] dark:text-[#94A3B8]">
                  Live modeled regional feeds
                </p>
              </div>
              <span className="text-xs font-medium text-[#68748A] dark:text-[#94A3B8]">
                {comparedItems.length} places
              </span>
            </div>

            <div className="mt-3 divide-y divide-[#EAF3FF] dark:divide-[#1E2A5E]">
              {comparedItems.map(({ location: loc, data: cityData }) => {
                const compIdx = getComparableExploreAqi(cityData);
                const accent = compIdx?.category?.accentHex ?? '#11163F';
                return (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => {
                      setSelectedCityId(loc.id);
                      setFocusTrigger({
                        lat: loc.latitude,
                        lon: loc.longitude,
                        distance: 3.1,
                        nonce: Date.now(),
                      });
                    }}
                    className="flex w-full items-center justify-between py-3 text-left transition-colors hover:opacity-85"
                  >
                    <div>
                      <p className="font-display text-sm font-bold text-[#11163F] dark:text-[#F8FAFC]">
                        {loc.name}
                      </p>
                      <p className="text-[11px] text-[#68748A] dark:text-[#94A3B8]">
                        {loc.country} · {compIdx ? `${formatShortStandard(compIdx.standard)} · ` : ''}
                        {compIdx?.category?.label ?? 'Loading'}
                      </p>
                    </div>
                    <span className="font-mono text-base font-bold" style={{ color: accent }}>
                      {compIdx?.value !== null && compIdx?.value !== undefined ? Math.round(compIdx.value) : '—'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 rounded-2xl border border-[#EAF3FF] bg-[#F4F8FF] p-3 text-[11px] leading-relaxed text-[#68748A] dark:border-[#1E2A5E] dark:bg-[#0B122A] dark:text-[#94A3B8]">
              Values are modeled Open-Meteo / CAMS atmospheric estimates and do not directly mirror roadside monitoring stations.
            </div>
          </div>
        </div>
      </section>

      {/* Head-to-Head Visual City Comparison */}
      {comparedItems.length === 2 && (
        <RevealSection>
          <section
            aria-label="Side-by-side city comparison"
            className="rounded-[28px] border border-[#DCEBFF] bg-white p-5 shadow-[0_10px_30px_rgba(17,22,63,0.045)] dark:border-[#1E2A5E] dark:bg-[#11183D] sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAF3FF] pb-4 dark:border-[#1E2A5E]">
              <h2 className="font-display text-lg font-bold text-[#11163F] dark:text-[#F8FAFC]">
                Head-to-head: {comparedItems[0].location.name} vs {comparedItems[1].location.name}
              </h2>
              {comparisonSummary && (
                <p className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                  {comparisonSummary}
                </p>
              )}
            </div>

            <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-5">
                {comparedItems.map(({ location: loc, data: cityData }) => {
                  const compIdx = getComparableExploreAqi(cityData);
                  const accent = compIdx?.category?.accentHex ?? '#68748A';
                  return (
                    <div
                      key={loc.id}
                      className="rounded-2xl border border-[#DCEBFF] bg-[#F4F8FF] p-4 dark:border-[#1E2A5E] dark:bg-[#0D1536]"
                    >
                      <p className="text-xs text-[#68748A] dark:text-[#94A3B8]">{loc.country}</p>
                      <h3 className="mt-0.5 font-display text-lg font-bold text-[#11163F] dark:text-[#F8FAFC]">
                        {loc.name}
                      </h3>
                      {cityData && compIdx ? (
                        <div className="mt-3">
                          <p className="font-mono text-3xl font-bold" style={{ color: accent }}>
                            {compIdx.value !== null ? Math.round(compIdx.value) : '—'}
                          </p>
                          <p className="text-xs font-medium text-[#68748A] dark:text-[#CBD5E1]">
                            {formatShortStandard(compIdx.standard)} ·{' '}
                            {compIdx.category?.label ?? 'Unavailable'}
                          </p>
                        </div>
                      ) : (
                        <p className="mt-2 text-xs text-[#68748A]">Reading unavailable</p>
                      )}
                    </div>
                  );
                })}
              </div>

              {headToHeadMetrics.length > 0 && (
                <div className="space-y-3.5 lg:col-span-7">
                  {headToHeadMetrics.map((m) => {
                    const pctA =
                      m.valA !== null ? Math.min(100, Math.max(4, (m.valA / m.max) * 100)) : 0;
                    const pctB =
                      m.valB !== null ? Math.min(100, Math.max(4, (m.valB / m.max) * 100)) : 0;
                    return (
                      <div key={m.label} className="space-y-1.5 text-xs">
                        <div className="flex items-center justify-between text-[#68748A] dark:text-[#CBD5E1]">
                          <span className="font-semibold text-[#11163F] dark:text-[#F8FAFC]">
                            {m.label}
                          </span>
                          <span className="font-mono">
                            {comparedItems[0].location.name}{' '}
                            <strong className="text-[#11163F] dark:text-[#F8FAFC]">
                              {m.valA !== null ? m.valA.toFixed(m.label === 'US AQI' ? 0 : 1) : '—'}
                            </strong>{' '}
                            vs {comparedItems[1].location.name}{' '}
                            <strong className="text-[#11163F] dark:text-[#F8FAFC]">
                              {m.valB !== null ? m.valB.toFixed(m.label === 'US AQI' ? 0 : 1) : '—'}
                            </strong>{' '}
                            {m.unit}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div className="h-2 overflow-hidden rounded-full bg-[#EAF3FF] dark:bg-[#0B122A]">
                            <div
                              className="h-full rounded-full bg-[#2563EB] dark:bg-[#60A5FA]"
                              style={{ width: `${pctA}%` }}
                            />
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-[#EAF3FF] dark:bg-[#0B122A]">
                            <div
                              className="h-full rounded-full bg-[#11163F] dark:bg-[#C9DFFF]"
                              style={{ width: `${pctB}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </RevealSection>
      )}

      {/* Multi-City Grid */}
      {loading ? (
        <AirflowLoader label="Fetching live air-quality feeds across cities…" />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {readings.map(({ location: loc, data: cityData, error }) => {
            const isCurrent = currentLocation.id === loc.id;
            const isSelectedOnGlobe = selectedCityId === loc.id;
            const isCompared = compareIds.includes(loc.id);
            const compIdx = getComparableExploreAqi(cityData);
            const cat = compIdx?.category;
            const aqiVal = compIdx?.value ?? null;
            const scalePct = aqiVal !== null ? Math.min(100, Math.max(5, (aqiVal / 350) * 100)) : 0;

            return (
              <div
                key={loc.id}
                onClick={() => {
                  setSelectedCityId(loc.id);
                  setFocusTrigger({
                    lat: loc.latitude,
                    lon: loc.longitude,
                    distance: 3.1,
                    nonce: Date.now(),
                  });
                }}
                className={`bc-card-interactive flex flex-col justify-between rounded-3xl border p-5 ${
                  isSelectedOnGlobe
                    ? 'border-[#2563EB] bg-white shadow-[0_12px_32px_rgba(37,99,235,0.1)] dark:border-[#60A5FA] dark:bg-[#11183D]'
                    : isCurrent
                      ? 'border-[#11163F]/40 bg-white shadow-[0_8px_24px_rgba(17,22,63,0.04)] dark:border-[#60A5FA]/50 dark:bg-[#11183D]'
                      : 'border-[#DCEBFF] bg-white shadow-[0_6px_20px_rgba(17,22,63,0.03)] dark:border-[#1E2A5E] dark:bg-[#11183D]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs text-[#68748A] dark:text-[#94A3B8]">
                        {[loc.stateOrRegion, loc.country].filter(Boolean).join(', ')}
                      </p>
                      <h3 className="mt-0.5 font-display text-lg font-bold text-[#11163F] dark:text-[#F8FAFC]">
                        {loc.name}
                      </h3>
                    </div>

                    <button
                      type="button"
                      disabled={!cityData}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleCompare(loc.id);
                      }}
                      className={`bc-tab relative inline-flex min-h-[36px] items-center gap-1 rounded-full border px-3 text-xs font-semibold before:absolute before:-inset-y-1 before:inset-x-0 before:content-[''] disabled:cursor-not-allowed disabled:opacity-50 ${
                        isCompared
                          ? 'border-[#11163F] bg-[#11163F] text-white dark:border-[#EAF3FF] dark:bg-[#EAF3FF] dark:text-[#11163F]'
                          : 'border-[#DCEBFF] bg-[#F8FBFF] text-[#68748A] hover:text-[#11163F] dark:border-[#1E2A5E] dark:bg-[#0D1536] dark:text-[#CBD5E1]'
                      }`}
                    >
                      {isCompared && <Check className="h-3 w-3" />}
                      <span>{isCompared ? 'Comparing' : 'Compare'}</span>
                    </button>
                  </div>

                  {cityData && compIdx ? (
                    <div className="mt-4 space-y-2.5">
                      <div className="flex items-baseline justify-between">
                        <div>
                          <span
                            className="font-mono text-3xl font-bold"
                            style={{ color: cat?.accentHex }}
                          >
                            {aqiVal !== null ? Math.round(aqiVal) : '—'}
                          </span>
                          <span className="ml-2 text-xs text-[#68748A] dark:text-[#94A3B8]">
                            {formatShortStandard(compIdx.standard)}
                          </span>
                        </div>
                        <span
                          className="text-sm font-semibold"
                          style={{ color: cat?.accentHex ?? '#68748A' }}
                        >
                          {cat?.label ?? 'Unavailable'}
                        </span>
                      </div>

                      <div
                        className="h-1.5 w-full overflow-hidden rounded-full bg-[#EAF3FF] dark:bg-[#0B122A]"
                        aria-hidden="true"
                      >
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${scalePct}%`,
                            backgroundColor: cat?.accentHex ?? '#68748A',
                          }}
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#68748A] dark:text-[#94A3B8]">
                        <span className="font-mono">
                          PM2.5:{' '}
                          {cityData.pollutants.pm2_5.value !== null
                            ? `${cityData.pollutants.pm2_5.value.toFixed(1)} µg/m³`
                            : 'N/A'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{cityData.provenance.freshness}</span>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-4 text-xs text-rose-600 dark:text-rose-400">
                      {error ?? 'Data unavailable'}
                    </p>
                  )}
                </div>

                <div className="mt-4 border-t border-[#EAF3FF] pt-3 dark:border-[#1E2A5E]">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSwitchLocation(loc);
                    }}
                    disabled={isCurrent}
                    className="inline-flex min-h-[38px] w-full items-center justify-between rounded-full px-3 text-xs font-semibold text-[#11163F] transition-colors hover:bg-[#EAF3FF] disabled:text-[#68748A]/60 disabled:hover:bg-transparent dark:text-[#60A5FA] dark:hover:bg-[#172152]"
                  >
                    <span>{isCurrent ? 'Active Location' : 'Open city dashboard'}</span>
                    {!isCurrent && <ArrowRight className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
