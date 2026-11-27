import React, { useEffect, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Info, Minus } from 'lucide-react';
import type { AqiStandard, NormalizedAirQualityData } from '../../types/airQuality';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { InfoTrigger } from '../ui/InfoTrigger';

interface AqiGaugeProps {
  data: NormalizedAirQualityData;
  selectedStandard: AqiStandard;
  onSelectStandard: (std: AqiStandard) => void;
  onRefresh: () => void;
  refreshing: boolean;
  onOpenLearnTopic?: (slug?: string) => void;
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
  onOpenLearnTopic,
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
    activeIndex.value !== null ? Math.min(1, Math.max(0.05, activeIndex.value / maxScale)) : 0;

  const cx = 110;
  const cy = 110;
  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - ratio);

  const category = activeIndex.category;
  const accentHex = category?.accentHex ?? '#2563EB';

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
        : 'text-[#68748A] dark:text-[#C9DFFF]/80';

  const conditionHeading = category ? `${category.label} conditions` : 'Air quality summary';

  return (
    <section
      aria-label="Current Air Quality Index"
      className="bc-card-hover flex h-full flex-col justify-between rounded-3xl border border-[#DCEBFF] bg-white p-6 shadow-[0_10px_30px_rgba(17,22,63,0.045)] dark:border-[#24326B] dark:bg-[#11163F]/95 sm:p-7"
    >
      {/* Top Card Header: Eyebrow + Condition Heading + Standard Tabs */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="text-[11px] font-semibold tracking-[0.1em] text-[#68748A] uppercase dark:text-[#C9DFFF]/75">
              Air Quality Overview
            </p>
            <InfoTrigger
              topicId="what-is-aqi"
              label="What is AQI?"
              onOpenLearnTopic={onOpenLearnTopic}
            />
          </div>
          <h2
            key={conditionHeading}
            className="bc-heading-enter mt-1 font-display text-2xl font-extrabold tracking-tight text-[#11163F] dark:text-white"
          >
            {conditionHeading}
          </h2>
          <p className="mt-0.5 text-sm text-[#68748A] dark:text-[#C9DFFF]/80">
            {category
              ? category.summary
              : 'This AQI standard is unavailable from the current payload.'}
          </p>
        </div>

        {/* Clean Segmented Standard Switcher */}
        <div className="flex items-center gap-1.5 self-start shrink-0">
          <div
            className="inline-flex rounded-full border border-[#DCEBFF] bg-[#EAF3FF]/80 p-1 dark:border-[#24326B] dark:bg-[#192359]"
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
                  className={`bc-tab relative min-h-[34px] rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap shrink-0 before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-[''] focus-visible:outline-2 focus-visible:outline-[#11163F] ${
                    active
                      ? 'bg-white text-[#11163F] shadow-[0_2px_8px_rgba(17,22,63,0.08)] dark:bg-[#EAF3FF] dark:text-[#11163F]'
                      : 'text-[#68748A] hover:text-[#11163F] dark:text-[#C9DFFF]/75 dark:hover:text-white'
                  }`}
                >
                  {tab.shortLabel}
                </button>
              );
            })}
          </div>
          <InfoTrigger
            topicId="naqi-vs-us-aqi"
            label="Compare Indian NAQI vs US AQI vs EU AQI"
            onOpenLearnTopic={onOpenLearnTopic}
          />
        </div>
      </div>

      {/* Main Ring Gauge + Plain-Language Scale & Driver Breakdown */}
      <div className="my-6 grid grid-cols-1 items-center gap-6 sm:grid-cols-12">
        {/* Crisp Circular Dial */}
        <div className="flex flex-col items-center justify-center sm:col-span-5">
          <div className="relative flex h-52 w-52 items-center justify-center">
            <svg viewBox="0 0 220 220" className="h-full w-full -rotate-90" aria-hidden="true">
              <circle
                cx={cx}
                cy={cy}
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="16"
                className="text-[#EAF3FF] dark:text-[#192359]"
              />
              {activeIndex.value !== null && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={radius}
                  fill="none"
                  stroke={accentHex}
                  strokeWidth="16"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  style={{
                    transition: reducedMotion
                      ? 'none'
                      : 'stroke-dashoffset 600ms cubic-bezier(0.16, 1, 0.3, 1), stroke 300ms ease',
                  }}
                />
              )}
            </svg>

            <div
              key={`${selectedStandard}-${activeIndex.value ?? 'na'}`}
              className="bc-value-pop absolute inset-0 flex flex-col items-center justify-center px-4 text-center"
            >
              <span
                className="font-display text-5xl font-extrabold tracking-tight text-[#11163F] dark:text-white"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {activeIndex.value !== null ? displayValue : '—'}
              </span>
              <span className="mt-1 text-[11px] font-medium text-[#68748A] dark:text-[#C9DFFF]/75">
                {selectedStandard === 'IN_NAQI'
                  ? 'Indian NAQI'
                  : selectedStandard === 'US_AQI'
                    ? 'US EPA AQI'
                    : 'European AQI'}
              </span>
              <span
                className="mt-0.5 text-[11px] font-bold tracking-wider uppercase"
                style={{ color: accentHex }}
              >
                {category ? category.label : 'Unavailable'}
              </span>
              {activeIndex.value !== null && activeIndex.value > maxScale && (
                <span className="mt-0.5 font-mono text-[9px] text-rose-600 dark:text-rose-400">
                  (Exceeds {maxScale} scale ceiling)
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Context, Scale Legend & Outlook */}
        <div className="space-y-4 sm:col-span-7">
          <div>
            <h3 className="font-display text-lg font-bold text-[#11163F] dark:text-white">
              {category && category.severityLevel <= 2
                ? 'Air is generally acceptable.'
                : category && category.severityLevel === 3
                  ? 'Sensitive groups should take care.'
                  : 'Elevated pollution load detected.'}
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-[#68748A] dark:text-[#C9DFFF]/80">
              {activeIndex.note}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#68748A] dark:text-[#C9DFFF]/80">
            <span>
              Primary signal:{' '}
              <strong className="font-semibold text-[#11163F] dark:text-white">
                {(activeIndex.dominantPollutant !== undefined
                  ? activeIndex.dominantPollutantLabel
                  : activeIndex.standard === data.primaryAqi.standard
                    ? data.dominantPollutantLabel
                    : null) ?? 'Dominant pollutant unavailable'}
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
            {data.trend.bestUpcomingTime && data.trend.bestUpcomingAqi !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Best upcoming:{' '}
                  <strong className="font-mono text-[#11163F] dark:text-white">
                    {data.trend.bestUpcomingTime}
                  </strong>{' '}
                  (US AQI {data.trend.bestUpcomingAqi})
                </span>
              </>
            )}
          </div>

          {/* Standard Color Band Bar matching design reference */}
          <div className="space-y-2 border-t border-[#EAF3FF] pt-3 dark:border-[#24326B]">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="h-1.5 flex-1 rounded-full bg-[#059669]" />
              <span className="h-1.5 flex-1 rounded-full bg-[#0D9488]" />
              <span className="h-1.5 flex-1 rounded-full bg-[#D97706]" />
              <span className="h-1.5 flex-1 rounded-full bg-[#EA580C]" />
              <span className="h-1.5 flex-1 rounded-full bg-[#E11D48]" />
              <span
                className="h-1.5 flex-1 rounded-full"
                style={{
                  backgroundColor: selectedStandard === 'US_AQI' ? '#991B1B' : '#B91C1C',
                }}
              />
            </div>
            <p className="text-[11px] leading-relaxed text-[#68748A] dark:text-[#C9DFFF]/70">
              {selectedStandard === 'IN_NAQI'
                ? 'Good 0–50 · Satisfactory 51–100 · Moderate 101–200 · Poor 201–300 · Very Poor 301–400 · Severe 401–500'
                : selectedStandard === 'US_AQI'
                  ? 'Good 0–50 · Moderate 51–100 · USG 101–150 · Unhealthy 151–200 · Very Unhealthy 201–300 · Hazardous 301+'
                  : 'Good 0–20 · Fair 21–40 · Moderate 41–60 · Poor 61–80 · Very Poor 81–100 · Extremely Poor 100+'}
            </p>
          </div>
        </div>
      </div>

      {/* Clean Footer Context Note */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAF3FF] pt-3.5 text-xs text-[#68748A] dark:border-[#24326B] dark:text-[#C9DFFF]/75">
        <div className="inline-flex items-center gap-1.5">
          <Info className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#93C5FD]" />
          <span>{data.trend.summaryText}</span>
        </div>
        <div className="inline-flex items-center gap-1.5">
          <span>
            {data.provenance.dataType === 'measured' ? 'Measured Station' : 'Modeled Regional Grid'}
          </span>
          <InfoTrigger
            topicId="modeled-data"
            label="Explain modeled vs station air quality"
            onOpenLearnTopic={onOpenLearnTopic}
          />
        </div>
      </div>
    </section>
  );
};
