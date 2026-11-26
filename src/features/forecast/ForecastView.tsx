import React, { useMemo } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import type { HourlyAirQualityPoint, NormalizedAirQualityData } from '../../types/airQuality';
import { HourlyTrendChart } from '../../components/charts/HourlyTrendChart';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { getDateKeyFromIso, resolvePlannerDateKeys } from '../../services/planner/plannerService';

interface ForecastViewProps {
  data: NormalizedAirQualityData;
}

export const ForecastView: React.FC<ForecastViewProps> = ({ data }) => {
  const reducedMotion = useReducedMotion();

  const futurePoints = useMemo(() => {
    const future = data.hourly.filter((h) => h.isFuture);
    return future.length > 0 ? future : data.hourly;
  }, [data.hourly]);

  const tomorrowOutlook = useMemo(() => {
    const dateKeys = resolvePlannerDateKeys(data.hourly);
    const tomorrowKey = dateKeys[1];
    if (!tomorrowKey) return null;
    const pts = futurePoints.filter(
      (p) => getDateKeyFromIso(p.time) === tomorrowKey && p.usAqi !== null
    );
    if (pts.length === 0) return null;
    const aqis = pts.map((p) => p.usAqi!);
    const minAqi = Math.round(Math.min(...aqis));
    const maxAqi = Math.round(Math.max(...aqis));
    const avgAqi = Math.round(aqis.reduce((a, b) => a + b, 0) / aqis.length);
    const bestPt = pts.find((p) => Math.round(p.usAqi!) === minAqi);
    return {
      dateLabel: pts[0].dateLabel,
      minAqi,
      maxAqi,
      avgAqi,
      bestHour: bestPt?.hourLabel ?? 'Morning',
    };
  }, [data.hourly, futurePoints]);

  const DirectionIcon =
    data.trend.direction === 'improving'
      ? ArrowDownRight
      : data.trend.direction === 'worsening'
        ? ArrowUpRight
        : Minus;

  const directionLabel =
    data.trend.direction === 'improving'
      ? 'Improving over next 6h'
      : data.trend.direction === 'worsening'
        ? 'Worsening over next 6h'
        : data.trend.direction === 'steady'
          ? 'Steady conditions'
          : 'Trend insufficient';

  const directionTone =
    data.trend.direction === 'improving'
      ? 'text-emerald-700 dark:text-emerald-300'
      : data.trend.direction === 'worsening'
        ? 'text-amber-700 dark:text-amber-300'
        : 'text-slate-700 dark:text-slate-200';

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div className="border-b border-slate-900/10 pb-5 dark:border-white/10">
        <p className="text-xs font-medium text-teal-700 dark:text-teal-300">
          Modeled Atmospheric Outlook · {data.location.name}
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-4xl">
          Hourly &amp; Multi-Day Forecast
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
          {data.trend.summaryText}
        </p>
      </div>

      {/* Storytelling Horizon Ribbon */}
      <div className="grid grid-cols-1 divide-y divide-slate-200/80 overflow-hidden rounded-3xl border border-slate-200/85 bg-white/85 backdrop-blur-md dark:divide-slate-800 dark:border-slate-800/85 dark:bg-slate-900/80 sm:grid-cols-2 lg:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Near-Term Direction</p>
          <p className={`mt-1.5 inline-flex items-center gap-1.5 font-display text-lg font-bold ${directionTone}`}>
            <DirectionIcon className="h-5 w-5" />
            <span>{directionLabel}</span>
          </p>
          <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
            {data.trend.deltaNext6h !== null
              ? `${data.trend.deltaNext6h > 0 ? `+${data.trend.deltaNext6h}` : data.trend.deltaNext6h} US AQI pts (6h)`
              : 'Hourly delta unavailable'}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Best Available Window</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-teal-700 dark:text-teal-300">
            {data.trend.bestUpcomingAqi !== null ? `US AQI ${data.trend.bestUpcomingAqi}` : 'Unavailable'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {data.trend.bestUpcomingTime ?? '—'}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Peak Risk Window</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-amber-700 dark:text-amber-300">
            {data.trend.peakUpcomingAqi !== null ? `US AQI ${data.trend.peakUpcomingAqi}` : 'Unavailable'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {data.trend.peakUpcomingTime ?? '—'}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tomorrow {tomorrowOutlook ? `(${tomorrowOutlook.dateLabel})` : ''}
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {tomorrowOutlook ? `${tomorrowOutlook.minAqi}–${tomorrowOutlook.maxAqi}` : 'Unavailable'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {tomorrowOutlook
              ? `Avg US AQI ${tomorrowOutlook.avgAqi} · Best near ${tomorrowOutlook.bestHour}`
              : 'Extended day forecast unavailable'}
          </p>
        </div>
      </div>

      {/* 48h Primary Trajectory */}
      <HourlyTrendChart
        hourly={data.hourly}
        title="48-Hour Air-Quality Trajectory"
        subtitle="Switch between US AQI, PM2.5, PM10, NO2, and O3"
        hoursToShow={48}
      />

      {/* PM2.5 vs PM10 Comparison Chart */}
      <section className="rounded-3xl border border-slate-200/85 bg-white/85 p-5 backdrop-blur-sm dark:border-slate-800/85 dark:bg-slate-900/80 sm:p-6">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            Fine vs Coarse Particulates: PM2.5 &amp; PM10
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Hourly modeled concentrations in µg/m³ across the next 48 hours · Dashed guide at CPCB PM2.5 60 µg/m³
          </p>
        </div>

        <div className="mt-5 h-64 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={futurePoints.slice(0, 48)} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.2)" vertical={false} />
              <XAxis
                dataKey="hourLabel"
                tick={{ fontSize: 11, fill: '#64748B' }}
                tickLine={false}
                axisLine={false}
                minTickGap={32}
              />
              <YAxis tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} axisLine={false} width={40} />
              <ReferenceLine
                y={60}
                stroke="#D97706"
                strokeDasharray="4 4"
                strokeOpacity={0.45}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const pt = payload[0].payload as HourlyAirQualityPoint;
                  return (
                    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-md dark:border-slate-700 dark:bg-slate-900">
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {pt.hourLabel} · {pt.dateLabel}
                      </p>
                      <p className="mt-1 font-mono text-amber-700 dark:text-amber-300">
                        PM2.5: {pt.pm2_5 !== null ? `${pt.pm2_5.toFixed(1)} µg/m³` : 'Unavailable'}
                      </p>
                      <p className="mt-0.5 font-mono text-sky-700 dark:text-sky-300">
                        PM10: {pt.pm10 !== null ? `${pt.pm10.toFixed(1)} µg/m³` : 'Unavailable'}
                      </p>
                    </div>
                  );
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Line
                type="monotone"
                dataKey="pm2_5"
                name="PM2.5 (µg/m³)"
                stroke="#D97706"
                strokeWidth={2.2}
                dot={false}
                isAnimationActive={!reducedMotion}
              />
              <Line
                type="monotone"
                dataKey="pm10"
                name="PM10 (µg/m³)"
                stroke="#0284C7"
                strokeWidth={2.2}
                dot={false}
                isAnimationActive={!reducedMotion}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Hourly Breakdown List (Mobile Cards + Desktop Table) */}
      <section className="rounded-3xl border border-slate-200/85 bg-white/85 p-5 backdrop-blur-sm dark:border-slate-800/85 dark:bg-slate-900/80 sm:p-6">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
          Next 24 Hours Breakdown
        </h2>

        <div className="mt-4 space-y-2.5 sm:hidden">
          {futurePoints.slice(0, 24).map((pt) => (
            <div
              key={pt.time}
              className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-3 dark:border-slate-800 dark:bg-slate-950/40"
            >
              <div>
                <p className="font-mono text-xs font-medium text-slate-800 dark:text-slate-200">
                  {pt.hourLabel} · {pt.dateLabel}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  PM2.5 {pt.pm2_5 !== null ? `${pt.pm2_5.toFixed(1)}` : '—'} · Wind{' '}
                  {pt.windSpeedKmh !== null ? `${pt.windSpeedKmh.toFixed(0)} km/h` : '—'}
                </p>
              </div>
              <div className="text-right">
                <span className="font-mono text-base font-semibold text-slate-900 dark:text-slate-50">
                  {pt.usAqi !== null ? Math.round(pt.usAqi) : '—'}
                </span>
                <span className="block text-[10px] text-slate-500 dark:text-slate-400">US AQI</span>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 hidden overflow-x-auto sm:block">
          <table className="w-full min-w-[540px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-4 font-medium">Time</th>
                <th className="py-2.5 pr-4 font-medium">US AQI</th>
                <th className="py-2.5 pr-4 font-medium">PM2.5</th>
                <th className="py-2.5 pr-4 font-medium">PM10</th>
                <th className="py-2.5 pr-4 font-medium">Wind</th>
                <th className="py-2.5 font-medium">Temp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {futurePoints.slice(0, 24).map((pt) => (
                <tr key={pt.time} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 pr-4 font-mono text-xs text-slate-700 dark:text-slate-300">
                    {pt.hourLabel} · {pt.dateLabel}
                  </td>
                  <td className="py-2.5 pr-4 font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {pt.usAqi !== null ? Math.round(pt.usAqi) : '—'}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-slate-700 dark:text-slate-300">
                    {pt.pm2_5 !== null ? `${pt.pm2_5.toFixed(1)} µg/m³` : 'Unavailable'}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-slate-700 dark:text-slate-300">
                    {pt.pm10 !== null ? `${pt.pm10.toFixed(1)} µg/m³` : 'Unavailable'}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-slate-600 dark:text-slate-400">
                    {pt.windSpeedKmh !== null ? `${pt.windSpeedKmh.toFixed(0)} km/h` : '—'}
                  </td>
                  <td className="py-2.5 font-mono text-slate-600 dark:text-slate-400">
                    {pt.temperatureC !== null ? `${pt.temperatureC.toFixed(1)}°C` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
