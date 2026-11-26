import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Info, Minus, RefreshCw, Sparkles } from 'lucide-react';
import type { AqiStandard, NormalizedAirQualityData } from '../../types/airQuality';
import { useReducedMotion } from '../../hooks/useReducedMotion';

interface AqiGaugeProps {
  data: NormalizedAirQualityData;
  selectedStandard: AqiStandard;
  onSelectStandard: (std: AqiStandard) => void;
  onRefresh: () => void;
  refreshing: boolean;
}

const STANDARD_TABS: Array<{ id: AqiStandard; shortLabel: string }> = [
  { id: 'IN_NAQI', shortLabel: 'Indian NAQI' },
  { id: 'US_AQI', shortLabel: 'US AQI' },
  { id: 'EU_EAQI', shortLabel: 'EU AQI' },
];

export const AqiGauge: React.FC<AqiGaugeProps> = ({
  data,
  selectedStandard,
  onSelectStandard,
  onRefresh,
  refreshing,
}) => {
  const reducedMotion = useReducedMotion();
  const activeIndex = data.availableIndices[selectedStandard] ?? data.primaryAqi;
  const targetValue = activeIndex.value ?? 0;

  const [displayValue, setDisplayValue] = useState<number>(targetValue);

  useEffect(() => {
    if (activeIndex.value === null) {
      setDisplayValue(0);
      return;
    }
    if (reducedMotion) {
      setDisplayValue(Math.round(activeIndex.value));
      return;
    }

    let rafId = 0;
    const startVal = displayValue;
    const endVal = Math.round(activeIndex.value);
    if (startVal === endVal) return;

    const startTime = performance.now();
    const duration = 520;

    const tick = (now: number) => {
      const elapsed = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      setDisplayValue(Math.round(startVal + (endVal - startVal) * eased));
      if (elapsed < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex.value, selectedStandard, reducedMotion]);

  const maxScale = selectedStandard === 'EU_EAQI' ? 120 : 500;
  const ratio =
    activeIndex.value !== null ? Math.min(1, Math.max(0.03, activeIndex.value / maxScale)) : 0;

  const cx = 115;
  const cy = 114;
  const radius = 86;
  const circumference = 2 * Math.PI * radius;
  const arcFraction = 240 / 360;
  const arcLength = circumference * arcFraction;
  const strokeDashoffset = arcLength * (1 - ratio);

  const ticks = useMemo(() => {
    const count = 24;
    return Array.from({ length: count + 1 }, (_, idx) => {
      const deg = 150 + (idx / count) * 240;
      const rad = (deg * Math.PI) / 180;
      const isMajor = idx % 6 === 0;
      const innerR = isMajor ? 69 : 73;
      const outerR = 77;
      return {
        x1: cx + innerR * Math.cos(rad),
        y1: cy + innerR * Math.sin(rad),
        x2: cx + outerR * Math.cos(rad),
        y2: cy + outerR * Math.sin(rad),
        isMajor,
      };
    });
  }, []);

  const category = activeIndex.category;
  const accentHex = category?.accentHex ?? '#64748B';

  const formattedTime = data.provenance.timestampIso
    ? new Date(data.provenance.timestampIso).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Unavailable';

  const freshnessLabel =
    data.provenance.freshness === 'fresh'
      ? `Fresh${data.provenance.ageMinutes !== null ? ` · ${data.provenance.ageMinutes}m ago` : ''}`
      : data.provenance.freshness === 'aging'
        ? `Aging · ${data.provenance.ageMinutes}m ago`
        : data.provenance.freshness === 'stale'
          ? `Stale · ${data.provenance.ageMinutes}m ago`
          : 'Freshness unknown';

  const TrendIcon =
    data.trend.direction === 'improving'
      ? ArrowDownRight
      : data.trend.direction === 'worsening'
        ? ArrowUpRight
        : Minus;

  const trendTone =
    data.trend.direction === 'improving'
      ? 'text-emerald-700 dark:text-emerald-300'
      : data.trend.direction === 'worsening'
        ? 'text-amber-700 dark:text-amber-300'
        : 'text-slate-600 dark:text-slate-300';

  return (
    <section aria-label="Current Air Quality Index" className="relative flex flex-col justify-between">
      {/* Open-Canvas Location & Standard Header */}
      <div className="flex flex-col gap-4 border-b border-slate-900/10 pb-5 dark:border-white/10 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
            {data.location.stateOrRegion ? `${data.location.stateOrRegion}, ` : ''}
            {data.location.country} ·{' '}
            {data.provenance.dataType === 'measured' ? 'Measured Station' : 'Modeled Regional Grid'}
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-5xl">
            {data.location.name}
          </h1>
        </div>

        {/* Standard Segmented Control */}
        <div
          className="inline-flex self-start rounded-xl border border-slate-200/90 bg-white/80 p-1 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/80"
          role="group"
          aria-label="AQI Standard"
        >
          {STANDARD_TABS.map((tab) => {
            const active = selectedStandard === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectStandard(tab.id)}
                className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-all duration-150 focus-visible:outline-2 focus-visible:outline-teal-600 ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs dark:bg-teal-600 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {tab.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Atmospheric Dial + Editorial Interpretation */}
      <div className="mt-6 grid grid-cols-1 items-center gap-6 sm:grid-cols-12">
        {/* Calibrated Atmospheric Gauge */}
        <div className="relative flex flex-col items-center justify-center sm:col-span-5">
          <div
            className="pointer-events-none absolute inset-4 rounded-full opacity-20 blur-2xl dark:opacity-25"
            style={{ backgroundColor: accentHex }}
            aria-hidden="true"
          />
          <div className="relative flex h-56 w-60 items-center justify-center sm:h-60 sm:w-64">
            <svg viewBox="0 0 230 220" className="h-full w-full overflow-visible" aria-hidden="true">
              <circle
                cx={cx}
                cy={cy}
                r="100"
                fill="none"
                stroke={accentHex}
                strokeWidth="1"
                strokeOpacity={category && category.severityLevel >= 4 ? '0.28' : '0.14'}
                strokeDasharray="3 5"
              />

              {ticks.map((t, idx) => (
                <line
                  key={idx}
                  x1={t.x1}
                  y1={t.y1}
                  x2={t.x2}
                  y2={t.y2}
                  stroke="currentColor"
                  strokeWidth={t.isMajor ? '1.75' : '1'}
                  className={
                    t.isMajor
                      ? 'text-slate-400/70 dark:text-slate-600'
                      : 'text-slate-300/70 dark:text-slate-700/80'
                  }
                />
              ))}

              <circle
                cx={cx}
                cy={cy}
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="13"
                strokeLinecap="round"
                strokeDasharray={`${arcLength} ${circumference}`}
                transform={`rotate(150 ${cx} ${cy})`}
                className="text-slate-200/80 dark:text-slate-800/90"
              />

              {activeIndex.value !== null && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={radius}
                  fill="none"
                  stroke={accentHex}
                  strokeWidth="13"
                  strokeLinecap="round"
                  strokeDasharray={`${arcLength} ${circumference}`}
                  strokeDashoffset={strokeDashoffset}
                  transform={`rotate(150 ${cx} ${cy})`}
                  style={{
                    transition: reducedMotion
                      ? 'none'
                      : 'stroke-dashoffset 600ms cubic-bezier(0.16, 1, 0.3, 1), stroke 300ms ease',
                  }}
                />
              )}
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center pt-3 text-center">
              <span className="text-[11px] font-medium tracking-wide text-slate-500 dark:text-slate-400">
                {selectedStandard === 'IN_NAQI'
                  ? 'IN NAQI (24h Est.)'
                  : selectedStandard === 'US_AQI'
                    ? 'US EPA AQI'
                    : 'European AQI'}
              </span>
              <span
                className="mt-0.5 font-mono text-5xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 sm:text-6xl"
                style={{ color: activeIndex.value !== null ? accentHex : undefined }}
              >
                {activeIndex.value !== null ? displayValue : '—'}
              </span>
              <span className="mt-1 font-display text-base font-bold text-slate-900 dark:text-slate-50">
                {category ? category.label : 'Unavailable'}
              </span>
              {category && (
                <span className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  Band {category.rangeLabel}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Plain-Language Interpretation & Live Trajectory */}
        <div className="space-y-4 sm:col-span-7">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
            <span className="font-medium">{activeIndex.standardName}</span>
            <span aria-hidden="true">·</span>
            <span>
              Primary driver:{' '}
              <strong className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                {data.dominantPollutantLabel ?? 'Unavailable'}
              </strong>
            </span>
            {data.trend.deltaNext6h !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span className={`inline-flex items-center gap-1 font-mono font-semibold ${trendTone}`}>
                  <TrendIcon className="h-3.5 w-3.5" />
                  <span>
                    {data.trend.deltaNext6h > 0
                      ? `+${data.trend.deltaNext6h} in 6h`
                      : `${data.trend.deltaNext6h} in 6h`}
                  </span>
                </span>
              </>
            )}
          </div>

          <p className="font-display text-lg font-medium leading-relaxed text-slate-900 dark:text-slate-100 sm:text-xl">
            {category
              ? category.summary
              : 'This AQI standard cannot be computed from the current payload.'}
          </p>

          {/* Open-Canvas Tonal Horizon Callout */}
          <div className="rounded-2xl border border-slate-200/80 bg-white/75 p-4 backdrop-blur-sm dark:border-slate-800/80 dark:bg-slate-900/65">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Next 6-Hour Outlook</span>
              </span>
              {data.trend.bestUpcomingTime && data.trend.bestUpcomingAqi !== null && (
                <span className="font-mono text-xs font-medium text-teal-700 dark:text-teal-300">
                  Cleanest: {data.trend.bestUpcomingTime} (US AQI {data.trend.bestUpcomingAqi})
                </span>
              )}
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {data.trend.summaryText}
            </p>
          </div>

          <div className="flex items-start gap-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <p>{activeIndex.note}</p>
          </div>
        </div>
      </div>

      {/* Unboxed Footer Telemetry Row */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-900/10 pt-4 text-xs text-slate-600 dark:border-white/10 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span>{data.provenance.providerName}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono">Reading {formattedTime}</span>
          <span aria-hidden="true">·</span>
          <span
            className={
              data.provenance.freshness === 'stale'
                ? 'font-medium text-amber-700 dark:text-amber-400'
                : ''
            }
          >
            {freshnessLabel}
          </span>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-teal-800 transition-colors hover:bg-white/80 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-teal-600 dark:text-teal-300 dark:hover:bg-slate-800/70"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>{refreshing ? 'Refreshing…' : 'Refresh data'}</span>
        </button>
      </div>
    </section>
  );
};
