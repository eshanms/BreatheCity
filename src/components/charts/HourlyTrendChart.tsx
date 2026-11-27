import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { HourlyAirQualityPoint } from '../../types/airQuality';
import { useReducedMotion } from '../../hooks/useReducedMotion';

type MetricKey = 'usAqi' | 'pm2_5' | 'pm10' | 'no2' | 'o3';

const METRIC_OPTIONS: Array<{
  key: MetricKey;
  label: string;
  unit: string;
  color: string;
  guideValue?: number;
  guideLabel?: string;
}> = [
  { key: 'usAqi', label: 'US AQI', unit: 'AQI', color: '#3B82F6', guideValue: 100, guideLabel: 'Sensitive (100)' },
  { key: 'pm2_5', label: 'PM2.5', unit: 'µg/m³', color: '#D97706', guideValue: 60, guideLabel: 'CPCB 60 µg/m³' },
  { key: 'pm10', label: 'PM10', unit: 'µg/m³', color: '#EA580C', guideValue: 100, guideLabel: 'CPCB 100 µg/m³' },
  { key: 'no2', label: 'NO2', unit: 'µg/m³', color: '#2563EB', guideValue: 80, guideLabel: 'CPCB 80 µg/m³' },
  { key: 'o3', label: 'O3', unit: 'µg/m³', color: '#6366F1', guideValue: 100, guideLabel: 'CPCB 100 µg/m³' },
];

interface HourlyTrendChartProps {
  hourly: HourlyAirQualityPoint[];
  title?: string;
  subtitle?: string;
  hoursToShow?: number;
}

export const HourlyTrendChart: React.FC<HourlyTrendChartProps> = ({
  hourly,
  title = 'Air quality trend',
  subtitle = 'Hourly modeled air-quality trajectory',
  hoursToShow = 24,
}) => {
  const [metric, setMetric] = useState<MetricKey>('usAqi');
  const [horizon, setHorizon] = useState<24 | 48>(hoursToShow >= 48 ? 48 : 24);
  const reducedMotion = useReducedMotion();

  const activeMetric = METRIC_OPTIONS.find((m) => m.key === metric) ?? METRIC_OPTIONS[0];

  const chartData = useMemo(() => {
    const upcoming = hourly.filter((h) => h.isFuture);
    const source = upcoming.length >= 6 ? upcoming : hourly;
    return source.slice(0, horizon).map((pt) => ({
      ...pt,
      axisLabel: pt.hourLabel,
      value: pt[metric],
    }));
  }, [hourly, horizon, metric]);

  const stats = useMemo(() => {
    const nums = chartData.map((d) => d.value).filter((v): v is number => v !== null);
    if (nums.length === 0) return null;
    return {
      min: Math.round(Math.min(...nums) * 10) / 10,
      max: Math.round(Math.max(...nums) * 10) / 10,
    };
  }, [chartData]);

  const hasValidData = chartData.some((d) => d.value !== null);

  return (
    <section
      aria-label={title}
      className="bc-card-hover flex h-full flex-col justify-between rounded-3xl border border-[#DCEBFF] bg-white p-6 shadow-[0_10px_30px_rgba(17,22,63,0.045)] dark:border-[#24326B] dark:bg-[#11163F]/95"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="font-display text-lg font-extrabold text-[#11163F] dark:text-white">
              {title}
            </h2>
            {stats && (
              <span className="font-mono text-xs text-[#68748A] dark:text-[#C9DFFF]/75">
                Range {stats.min}–{stats.max} {activeMetric.unit}
              </span>
            )}
          </div>
          <p className="text-xs text-[#68748A] dark:text-[#C9DFFF]/75">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* 24h / 48h Horizon Toggle */}
          <div
            className="inline-flex rounded-full border border-[#DCEBFF] bg-[#EAF3FF]/70 p-0.5 dark:border-[#24326B] dark:bg-[#192359]"
            role="group"
            aria-label="Chart horizon"
          >
            {([24, 48] as const).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHorizon(h)}
                className={`bc-tab relative min-h-[32px] rounded-full px-3 text-xs font-semibold before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-[''] focus-visible:outline-2 focus-visible:outline-[#11163F] ${
                  horizon === h
                    ? 'bg-[#11163F] text-white dark:bg-[#EAF3FF] dark:text-[#11163F]'
                    : 'text-[#68748A] hover:text-[#11163F] dark:text-[#C9DFFF]/75'
                }`}
              >
                {h} h
              </button>
            ))}
          </div>

          {/* Metric Switcher */}
          <div
            className="inline-flex flex-wrap gap-0.5 rounded-full border border-[#DCEBFF] bg-[#EAF3FF]/70 p-0.5 dark:border-[#24326B] dark:bg-[#192359]"
            role="group"
            aria-label="Chart metric"
          >
            {METRIC_OPTIONS.map((opt) => {
              const active = metric === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setMetric(opt.key)}
                  className={`bc-tab relative min-h-[32px] rounded-full px-2.5 text-xs font-medium whitespace-nowrap shrink-0 before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-[''] focus-visible:outline-2 focus-visible:outline-[#11163F] ${
                    active
                      ? 'bg-white font-semibold text-[#11163F] shadow-xs dark:bg-[#EAF3FF] dark:text-[#11163F]'
                      : 'text-[#68748A] hover:text-[#11163F] dark:text-[#C9DFFF]/75 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {!hasValidData ? (
        <div className="mt-6 flex h-56 items-center justify-center rounded-2xl border border-dashed border-[#C9DFFF] text-sm text-[#68748A] dark:border-[#24326B] dark:text-[#C9DFFF]/70">
          Hourly forecast data is unavailable for this metric.
        </div>
      ) : (
        <div className="mt-5 h-64 w-full min-w-0 sm:h-72">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 14, right: 12, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id={`grad-${metric}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={activeMetric.color} stopOpacity={0.28} />
                  <stop offset="95%" stopColor={activeMetric.color} stopOpacity={0.01} />
                </linearGradient>
              </defs>
              {metric === 'usAqi' && (
                <>
                  <ReferenceArea y1={0} y2={50} fill="#10B981" fillOpacity={0.04} />
                  <ReferenceArea y1={50} y2={100} fill="#3B82F6" fillOpacity={0.03} />
                </>
              )}
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(104, 116, 138, 0.16)" vertical={false} />
              <XAxis
                dataKey="axisLabel"
                tick={{ fontSize: 11, fill: '#68748A' }}
                tickLine={false}
                axisLine={false}
                interval="preserveStartEnd"
                minTickGap={28}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#68748A' }}
                tickLine={false}
                axisLine={false}
                width={42}
              />
              {activeMetric.guideValue !== undefined && (
                <ReferenceLine
                  y={activeMetric.guideValue}
                  stroke="#D97706"
                  strokeDasharray="4 4"
                  strokeOpacity={0.55}
                  label={{
                    value: activeMetric.guideLabel,
                    position: 'insideTopRight',
                    fill: '#B45309',
                    fontSize: 10,
                  }}
                />
              )}
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const pt = payload[0].payload as HourlyAirQualityPoint & { value: number | null };
                  return (
                    <div className="rounded-2xl bg-[#11163F] px-3.5 py-2.5 text-xs text-white shadow-[0_12px_28px_rgba(17,22,63,0.28)]">
                      <p className="font-mono text-sm font-bold text-white">
                        {pt.value !== null ? `${pt.value} ${activeMetric.unit}` : 'Unavailable'}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#C9DFFF]">
                        {pt.hourLabel} · {pt.dateLabel}
                        {pt.windSpeedKmh !== null ? ` · Wind ${pt.windSpeedKmh.toFixed(0)} km/h` : ''}
                      </p>
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke={activeMetric.color}
                strokeWidth={2.5}
                fillOpacity={1}
                fill={`url(#grad-${metric})`}
                isAnimationActive={!reducedMotion}
                animationDuration={550}
                connectNulls={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
};
