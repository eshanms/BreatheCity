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
  { key: 'usAqi', label: 'US AQI', unit: 'AQI', color: '#0D9488', guideValue: 100, guideLabel: 'Sensitive (100)' },
  { key: 'pm2_5', label: 'PM2.5', unit: 'µg/m³', color: '#D97706', guideValue: 60, guideLabel: 'CPCB 60 µg/m³' },
  { key: 'pm10', label: 'PM10', unit: 'µg/m³', color: '#EA580C', guideValue: 100, guideLabel: 'CPCB 100 µg/m³' },
  { key: 'no2', label: 'NO2', unit: 'µg/m³', color: '#0284C7', guideValue: 80, guideLabel: 'CPCB 80 µg/m³' },
  { key: 'o3', label: 'O3', unit: 'µg/m³', color: '#4F46E5', guideValue: 100, guideLabel: 'CPCB 100 µg/m³' },
];

interface HourlyTrendChartProps {
  hourly: HourlyAirQualityPoint[];
  title?: string;
  subtitle?: string;
  hoursToShow?: number;
}

export const HourlyTrendChart: React.FC<HourlyTrendChartProps> = ({
  hourly,
  title = '24-Hour Air-Quality Trajectory',
  subtitle = 'Upcoming hourly modeled forecast',
  hoursToShow = 24,
}) => {
  const [metric, setMetric] = useState<MetricKey>('usAqi');
  const reducedMotion = useReducedMotion();

  const activeMetric = METRIC_OPTIONS.find((m) => m.key === metric) ?? METRIC_OPTIONS[0];

  const chartData = useMemo(() => {
    const upcoming = hourly.filter((h) => h.isFuture);
    const source = upcoming.length >= 6 ? upcoming : hourly;
    return source.slice(0, hoursToShow).map((pt) => ({
      ...pt,
      axisLabel: pt.hourLabel,
      value: pt[metric],
    }));
  }, [hourly, hoursToShow, metric]);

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
      className="rounded-3xl border border-slate-200/85 bg-white/85 p-5 backdrop-blur-sm dark:border-slate-800/85 dark:bg-slate-900/80 sm:p-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              {title}
            </h2>
            {stats && (
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                Range {stats.min}–{stats.max} {activeMetric.unit}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>

        {/* Metric Switcher */}
        <div
          className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-950/60"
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
                className={`min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-teal-600 ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs dark:bg-teal-600 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {!hasValidData ? (
        <div className="mt-6 flex h-56 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
          Hourly forecast data is unavailable for this metric.
        </div>
      ) : (
        <div className="mt-5 h-64 w-full min-w-0 sm:h-72">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 14, right: 12, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id={`grad-${metric}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={activeMetric.color} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={activeMetric.color} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              {metric === 'usAqi' && (
                <>
                  <ReferenceArea y1={0} y2={50} fill="#10B981" fillOpacity={0.05} />
                  <ReferenceArea y1={50} y2={100} fill="#F59E0B" fillOpacity={0.04} />
                </>
              )}
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.2)" vertical={false} />
              <XAxis
                dataKey="axisLabel"
                tick={{ fontSize: 11, fill: '#64748B' }}
                tickLine={false}
                axisLine={false}
                interval="preserveStartEnd"
                minTickGap={28}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#64748B' }}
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
                    fill: '#D97706',
                    fontSize: 10,
                  }}
                />
              )}
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const pt = payload[0].payload as HourlyAirQualityPoint & { value: number | null };
                  return (
                    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-md dark:border-slate-700 dark:bg-slate-900">
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {pt.hourLabel} · {pt.dateLabel}
                      </p>
                      <p className="mt-1 font-mono text-sm font-semibold text-teal-700 dark:text-teal-300">
                        {pt.value !== null ? `${pt.value} ${activeMetric.unit}` : 'Unavailable'}
                      </p>
                      {pt.windSpeedKmh !== null && (
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          Wind {pt.windSpeedKmh.toFixed(0)} km/h
                        </p>
                      )}
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke={activeMetric.color}
                strokeWidth={2.4}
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
