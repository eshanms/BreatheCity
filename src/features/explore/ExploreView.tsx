import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Search } from 'lucide-react';
import type { LocationInfo, NormalizedAirQualityData } from '../../types/airQuality';
import { GLOBAL_BENCHMARK_CITIES, INDIA_MAJOR_CITIES } from '../../services/location/cities';
import { airQualityService } from '../../services/air-quality/airQualityService';
import { searchLocations } from '../../services/location/locationService';
import { AirflowLoader } from '../../components/ui/AirflowLoader';

interface ExploreViewProps {
  currentLocation: LocationInfo;
  onSwitchLocation: (loc: LocationInfo) => void;
}

interface CityReading {
  location: LocationInfo;
  data: NormalizedAirQualityData | null;
  error?: string;
}

const EXPLORE_PRESETS: LocationInfo[] = [
  ...INDIA_MAJOR_CITIES.slice(0, 8),
  ...GLOBAL_BENCHMARK_CITIES,
];

export const ExploreView: React.FC<ExploreViewProps> = ({
  currentLocation,
  onSwitchLocation,
}) => {
  const [readings, setReadings] = useState<CityReading[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<LocationInfo[]>([]);
  const [searching, setSearching] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>(['in-delhi', 'in-bengaluru']);

  useEffect(() => {
    let active = true;
    const loadAll = async () => {
      setLoading(true);
      const res = await airQualityService.getBatchAirQuality(EXPLORE_PRESETS);
      if (active) {
        setReadings(res);
        setLoading(false);
      }
    };
    void loadAll();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const found = await searchLocations(trimmed);
        if (!cancelled) {
          setSearchResults(found);
        }
      } catch {
        if (!cancelled) {
          setSearchResults([]);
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
  }, [searchQuery]);

  const handleInspectSearchCity = async (loc: LocationInfo) => {
    setSearchQuery('');
    setSearchResults([]);
    const existing = readings.find((r) => r.location.id === loc.id);
    if (!existing) {
      try {
        const data = await airQualityService.getAirQuality(loc);
        setReadings((prev) => [{ location: loc, data }, ...prev]);
      } catch (err) {
        setReadings((prev) => [
          {
            location: loc,
            data: null,
            error: err instanceof Error ? err.message : 'Unavailable',
          },
          ...prev,
        ]);
      }
    }
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 2) {
        return [prev[1], id];
      }
      return [...prev, id];
    });
  };

  const comparedItems = readings.filter((r) => compareIds.includes(r.location.id));

  const comparisonSummary = useMemo(() => {
    if (comparedItems.length !== 2) return null;
    const [first, second] = comparedItems;
    const aqi1 = first.data?.availableIndices.US_AQI.value ?? null;
    const aqi2 = second.data?.availableIndices.US_AQI.value ?? null;
    const pm1 = first.data?.pollutants.pm2_5.value ?? null;
    const pm2 = second.data?.pollutants.pm2_5.value ?? null;

    if (aqi1 === null || aqi2 === null) return null;
    const diff = Math.round(Math.abs(aqi1 - aqi2));
    if (diff === 0) {
      return `${first.location.name} and ${second.location.name} currently share nearly identical US AQI (${Math.round(aqi1)}).`;
    }
    const cleaner = aqi1 < aqi2 ? first.location.name : second.location.name;
    const higher = aqi1 < aqi2 ? second.location.name : first.location.name;
    const pmText =
      pm1 !== null && pm2 !== null
        ? ` · PM2.5 difference: ${Math.abs(pm1 - pm2).toFixed(1)} µg/m³`
        : '';
    return `${cleaner} is ${diff} US AQI points cleaner than ${higher}${pmText}`;
  }, [comparedItems]);

  const headToHeadMetrics = useMemo(() => {
    if (comparedItems.length !== 2) return [];
    const [a, b] = comparedItems;
    if (!a.data || !b.data) return [];

    const rows = [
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
    return rows;
  }, [comparedItems]);

  return (
    <div className="space-y-6">
      {/* Open-Canvas Header */}
      <div className="border-b border-slate-900/10 pb-5 dark:border-white/10">
        <p className="text-xs font-medium text-teal-700 dark:text-teal-300">
          India-First Urban Network · Live Open-Meteo Feeds
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-4xl">
          Explore &amp; Compare Cities
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
          Compare live atmospheric telemetry across Indian metros and global benchmarks, or search any city worldwide.
        </p>
      </div>

      {/* City Search Bar */}
      <div className="relative">
        <label htmlFor="explore-search-input" className="sr-only">
          Search a city to add to comparison
        </label>
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          id="explore-search-input"
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search any city to inspect live air quality (e.g. Varanasi, Surat, Singapore)…"
          className="h-12 w-full rounded-2xl border border-slate-200/85 bg-white/90 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 backdrop-blur-sm focus:border-teal-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-100"
        />

        {(searching || searchResults.length > 0) && (
          <div className="absolute left-0 right-0 top-14 z-20 rounded-2xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
            {searching ? (
              <p className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">Searching…</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {searchResults.map((res) => (
                  <button
                    key={res.id}
                    type="button"
                    onClick={() => void handleInspectSearchCity(res)}
                    className="flex min-h-[44px] w-full items-center justify-between px-4 py-2.5 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <span>
                      <strong className="font-medium text-slate-900 dark:text-slate-100">
                        {res.name}
                      </strong>{' '}
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {[res.stateOrRegion, res.country].filter(Boolean).join(', ')}
                      </span>
                    </span>
                    <span className="text-xs font-medium text-teal-700 dark:text-teal-300">
                      Add &amp; Inspect
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Head-to-Head Visual City Comparison */}
      {comparedItems.length === 2 && (
        <section
          aria-label="Side-by-side city comparison"
          className="rounded-3xl border border-slate-200/85 bg-white/85 p-5 backdrop-blur-md dark:border-slate-800/85 dark:bg-slate-900/80 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/75 pb-4 dark:border-slate-800">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Head-to-Head Comparison: {comparedItems[0].location.name} vs {comparedItems[1].location.name}
            </h2>
            {comparisonSummary && (
              <p className="text-xs font-medium text-teal-700 dark:text-teal-300">
                {comparisonSummary}
              </p>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* City Score Summaries */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-5">
              {comparedItems.map(({ location: loc, data: cityData }) => {
                const accent = cityData?.primaryAqi.category?.accentHex ?? '#64748B';
                return (
                  <div
                    key={loc.id}
                    className="rounded-2xl border border-slate-200/80 bg-slate-50/75 p-4 dark:border-slate-800 dark:bg-slate-950/40"
                  >
                    <p className="text-xs text-slate-500 dark:text-slate-400">{loc.country}</p>
                    <h3 className="mt-0.5 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                      {loc.name}
                    </h3>
                    {cityData ? (
                      <div className="mt-3">
                        <p
                          className="font-mono text-3xl font-semibold"
                          style={{ color: accent }}
                        >
                          {cityData.primaryAqi.value ?? '—'}
                        </p>
                        <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                          {cityData.primaryAqi.standard === 'IN_NAQI' ? 'IN NAQI Est.' : 'US AQI'} ·{' '}
                          {cityData.primaryAqi.category?.label ?? 'Unavailable'}
                        </p>
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-slate-500">Reading unavailable</p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Proportional Comparison Metric Bars */}
            {headToHeadMetrics.length > 0 && (
              <div className="space-y-3 lg:col-span-7">
                {headToHeadMetrics.map((m) => {
                  const pctA =
                    m.valA !== null ? Math.min(100, Math.max(4, (m.valA / m.max) * 100)) : 0;
                  const pctB =
                    m.valB !== null ? Math.min(100, Math.max(4, (m.valB / m.max) * 100)) : 0;
                  return (
                    <div key={m.label} className="space-y-1.5 text-xs">
                      <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                        <span className="font-medium">{m.label}</span>
                        <span className="font-mono">
                          {comparedItems[0].location.name}{' '}
                          <strong className="text-slate-900 dark:text-slate-100">
                            {m.valA !== null ? m.valA.toFixed(m.label === 'US AQI' ? 0 : 1) : '—'}
                          </strong>{' '}
                          vs {comparedItems[1].location.name}{' '}
                          <strong className="text-slate-900 dark:text-slate-100">
                            {m.valB !== null ? m.valB.toFixed(m.label === 'US AQI' ? 0 : 1) : '—'}
                          </strong>{' '}
                          {m.unit}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-teal-600 dark:bg-teal-400"
                            style={{ width: `${pctA}%` }}
                          />
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-slate-700 dark:bg-slate-300"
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
      )}

      {/* Multi-City Grid */}
      {loading ? (
        <AirflowLoader label="Fetching live air-quality feeds across cities…" />
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {readings.map(({ location: loc, data: cityData, error }) => {
            const isCurrent = currentLocation.id === loc.id;
            const isCompared = compareIds.includes(loc.id);
            const cat = cityData?.primaryAqi.category;
            const aqiVal = cityData?.primaryAqi.value ?? null;
            const scalePct = aqiVal !== null ? Math.min(100, Math.max(5, (aqiVal / 350) * 100)) : 0;

            return (
              <div
                key={loc.id}
                className={`flex flex-col justify-between rounded-2xl border p-5 backdrop-blur-sm transition-all ${
                  isCurrent
                    ? 'border-teal-600/70 bg-white shadow-xs dark:border-teal-400/60 dark:bg-slate-900'
                    : 'border-slate-200/85 bg-white/85 hover:border-slate-300 dark:border-slate-800/85 dark:bg-slate-900/80'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {[loc.stateOrRegion, loc.country].filter(Boolean).join(', ')}
                      </p>
                      <h3 className="mt-0.5 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                        {loc.name}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleCompare(loc.id)}
                      className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                        isCompared
                          ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-400 dark:bg-teal-950/40 dark:text-teal-200'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {isCompared && <Check className="h-3 w-3" />}
                      <span>{isCompared ? 'Comparing' : 'Compare'}</span>
                    </button>
                  </div>

                  {cityData ? (
                    <div className="mt-4 space-y-2.5">
                      <div className="flex items-baseline justify-between">
                        <div>
                          <span
                            className="font-mono text-3xl font-semibold text-slate-900 dark:text-slate-50"
                            style={{ color: cat?.accentHex }}
                          >
                            {aqiVal ?? '—'}
                          </span>
                          <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                            {cityData.primaryAqi.standard === 'IN_NAQI' ? 'IN NAQI Est.' : 'US AQI'}
                          </span>
                        </div>
                        <span className={`text-sm font-semibold ${cat?.textColorClass ?? 'text-slate-600'}`}>
                          {cat?.label ?? 'Unavailable'}
                        </span>
                      </div>

                      <div
                        className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                        aria-hidden="true"
                      >
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${scalePct}%`,
                            backgroundColor: cat?.accentHex ?? '#64748B',
                          }}
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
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

                <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => onSwitchLocation(loc)}
                    disabled={isCurrent}
                    className="inline-flex min-h-[38px] w-full items-center justify-between rounded-xl px-2 text-xs font-semibold text-teal-700 transition-colors hover:bg-teal-50 disabled:text-slate-400 disabled:hover:bg-transparent dark:text-teal-300 dark:hover:bg-teal-950/40"
                  >
                    <span>{isCurrent ? 'Active Location' : 'Switch to this city'}</span>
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
