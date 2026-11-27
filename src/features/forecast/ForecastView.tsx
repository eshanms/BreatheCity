import React, { useEffect, useMemo, useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { HourlyAirQualityPoint, NormalizedAirQualityData } from '../../types/airQuality';
import { getUsAqiCategory } from '../../services/air-quality/aqiCalculator';
import { InfoTrigger } from '../../components/ui/InfoTrigger';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { getDateKeyFromIso, resolvePlannerDateKeys } from '../../services/planner/plannerService';

interface ForecastViewProps {
  data: NormalizedAirQualityData;
  onOpenLearnTopic?: (slug?: string) => void;
}

export const ForecastView: React.FC<ForecastViewProps> = ({ data, onOpenLearnTopic }) => {
  const reducedMotion = useReducedMotion();

  const futurePoints = useMemo(() => {
    const future = data.hourly.filter((h) => h.isFuture);
    return future.length > 0 ? future : data.hourly;
  }, [data.hourly]);

  const maxAvailableHours = Math.min(72, futurePoints.length);
  const [horizonHours, setHorizonHours] = useState<48 | 72>(maxAvailableHours >= 60 ? 72 : 48);

  useEffect(() => {
    setHorizonHours(maxAvailableHours >= 60 ? 72 : 48);
  }, [data.location.id, maxAvailableHours]);

  const effectiveHorizon: 48 | 72 = maxAvailableHours >= 60 ? horizonHours : 48;
  const displayedHours = Math.min(effectiveHorizon, futurePoints.length) || effectiveHorizon;

  const forecastSeries = useMemo(() => {
    return futurePoints.slice(0, effectiveHorizon).map((pt, idx) => {
      // Shaded forecast uncertainty band widens gently further into horizon (never implying safer air)
      const spreadFactor = 0.07 + Math.min(0.18, idx * 0.0022);
      const val = pt.usAqi;
      const bandLow = val !== null ? Math.max(0, Math.round(val * (1 - spreadFactor))) : null;
      const bandHigh = val !== null ? Math.round(val * (1 + spreadFactor)) : null;
      return {
        ...pt,
        axisLabel: idx === 0 ? 'Now' : idx % 12 === 0 ? `+${idx}h` : pt.hourLabel,
        bandRange: bandLow !== null && bandHigh !== null ? [bandLow, bandHigh] : null,
      };
    });
  }, [futurePoints, effectiveHorizon]);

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
    const cat = getUsAqiCategory(avgAqi);
    return {
      dateLabel: pts[0].dateLabel,
      minAqi,
      maxAqi,
      avgAqi,
      bestHour: bestPt?.hourLabel ?? 'Morning',
      cat,
    };
  }, [data.hourly, futurePoints]);

  const pm25OutlookText = useMemo(() => {
    const first = futurePoints[0]?.pm2_5;
    const later = futurePoints[Math.min(11, futurePoints.length - 1)]?.pm2_5;
    if (first === null || first === undefined || later === null || later === undefined) {
      return { headline: 'Unavailable', detail: 'Hourly PM2.5 outlook unavailable' };
    }
    const diff = later - first;
    if (diff <= -6) return { headline: 'Settling later', detail: `${first.toFixed(0)} → ${later.toFixed(0)} µg/m³ over 12h` };
    if (diff >= 6) return { headline: 'Gradual buildup', detail: `${first.toFixed(0)} → ${later.toFixed(0)} µg/m³ over 12h` };
    return { headline: 'Steady fine particles', detail: `Near ${later.toFixed(0)} µg/m³ over 12h` };
  }, [futurePoints]);

  const o3OutlookText = useMemo(() => {
    const slice = futurePoints.slice(0, 24).map((p) => p.o3).filter((v): v is number => v !== null);
    if (slice.length === 0) return { headline: 'Unavailable', detail: 'Hourly O3 outlook unavailable' };
    const maxO3 = Math.max(...slice);
    return {
      headline: maxO3 >= 100 ? 'Afternoon peak' : 'Moderate daytime rise',
      detail: `Peak up to ${Math.round(maxO3)} µg/m³ · sunlight-linked`,
    };
  }, [futurePoints]);

  const bestWindowCat = getUsAqiCategory(data.trend.bestUpcomingAqi);
  const peakWindowCat = getUsAqiCategory(data.trend.peakUpcomingAqi);

  const horizonHeadline =
    data.trend.direction === 'improving'
      ? 'Conditions ease after the near-term turn.'
      : data.trend.direction === 'worsening'
        ? 'Pollutant build-up expected ahead.'
        : 'Conditions remain relatively steady ahead.';

  return (
    <div className="space-y-6">
      {/* Editorial Breadcrumb + Title */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <p className="font-medium text-[#68748A] dark:text-[#C9DFFF]/75">
            Forecast / <span className="font-semibold text-[#11163F] dark:text-white">{data.location.name}</span>
          </p>
          <span className="bc-badge-enter rounded-full border border-[#C9DFFF] bg-white/85 px-3 py-1 text-[11px] font-medium text-[#68748A] dark:border-[#24326B] dark:bg-[#11163F] dark:text-[#C9DFFF]/80">
            Modeled CAMS forecast · Live
          </span>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="bc-title-enter font-display text-3xl font-extrabold tracking-tight text-[#11163F] dark:text-white sm:text-4xl">
              See the air ahead.
            </h1>
            <p className="mt-1 text-sm text-[#68748A] dark:text-[#C9DFFF]/80">
              Understand the next {displayedHours} hours, the cleaner windows, and forecast uncertainty.
            </p>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-end">
            <span className="rounded-full border border-[#DCEBFF] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#11163F] shadow-xs dark:border-[#24326B] dark:bg-[#11163F] dark:text-white">
              US AQI forecast scale
            </span>
            <InfoTrigger
              topicId="forecast-uncertainty"
              compact={false}
              label="Forecast Uncertainty"
              onOpenLearnTopic={onOpenLearnTopic}
            />
          </div>
        </div>
      </div>

      {/* Horizon Summary Card */}
      <section className="bc-card-hover rounded-3xl border border-[#DCEBFF] bg-white p-6 shadow-[0_10px_30px_rgba(17,22,63,0.045)] dark:border-[#24326B] dark:bg-[#11163F]/95">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.1em] text-[#68748A] uppercase dark:text-[#C9DFFF]/75">
              {data.location.name} · Forecast Horizon
            </p>
            <h2 className="bc-heading-enter mt-1 font-display text-xl font-extrabold text-[#11163F] dark:text-white sm:text-2xl">
              {horizonHeadline}
            </h2>
            <p className="mt-1 text-sm text-[#68748A] dark:text-[#C9DFFF]/80">
              {data.trend.summaryText} Shaded uncertainty widens with horizon length.
            </p>
          </div>

          <div
            className="inline-flex self-start rounded-full border border-[#DCEBFF] bg-[#EAF3FF]/75 p-1 dark:border-[#24326B] dark:bg-[#192359]"
            role="group"
            aria-label="Forecast horizon"
          >
            {maxAvailableHours >= 60 && (
              <button
                type="button"
                onClick={() => setHorizonHours(72)}
                className={`bc-tab relative min-h-[34px] rounded-full px-3.5 text-xs font-semibold before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-[''] ${
                  effectiveHorizon === 72
                    ? 'bg-[#11163F] text-white dark:bg-[#EAF3FF] dark:text-[#11163F]'
                    : 'text-[#68748A] hover:text-[#11163F] dark:text-[#C9DFFF]/75'
                }`}
              >
                {maxAvailableHours} h
              </button>
            )}
            <button
              type="button"
              onClick={() => setHorizonHours(48)}
              className={`bc-tab relative min-h-[34px] rounded-full px-3.5 text-xs font-semibold before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-[''] ${
                effectiveHorizon === 48
                  ? 'bg-[#11163F] text-white dark:bg-[#EAF3FF] dark:text-[#11163F]'
                  : 'text-[#68748A] hover:text-[#11163F] dark:text-[#C9DFFF]/75'
              }`}
            >
              48 h
            </button>
          </div>
        </div>
      </section>

      {/* Main Split: Shaded Uncertainty Forecast Chart (Left) + 3 Window Cards (Right) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="bc-card-hover flex flex-col justify-between rounded-3xl border border-[#DCEBFF] bg-white p-6 shadow-[0_10px_30px_rgba(17,22,63,0.045)] dark:border-[#24326B] dark:bg-[#11163F]/95 lg:col-span-7">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#11163F] dark:text-white">
                  AQI forecast
                </h2>
                <p className="text-xs text-[#68748A] dark:text-[#C9DFFF]/75">
                  Hourly modeled US AQI curve with expanding forecast range
                </p>
              </div>
              <span className="text-xs font-medium text-[#68748A] dark:text-[#C9DFFF]/75">
                Uncertainty shaded
              </span>
            </div>

            <div className="mt-5 h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={forecastSeries} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(104, 116, 138, 0.16)" vertical={false} />
                  <XAxis
                    dataKey="axisLabel"
                    tick={{ fontSize: 11, fill: '#68748A' }}
                    tickLine={false}
                    axisLine={false}
                    minTickGap={34}
                  />
                  <YAxis tick={{ fontSize: 11, fill: '#68748A' }} tickLine={false} axisLine={false} width={40} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const pt = payload[0].payload as HourlyAirQualityPoint;
                      return (
                        <div className="rounded-2xl bg-[#11163F] px-3.5 py-2.5 text-xs text-white shadow-lg">
                          <p className="font-mono text-sm font-bold">
                            {pt.usAqi !== null ? `US AQI ${Math.round(pt.usAqi)}` : 'Unavailable'}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#C9DFFF]">
                            {pt.hourLabel} · {pt.dateLabel}
                            {pt.pm2_5 !== null ? ` · PM2.5 ${pt.pm2_5.toFixed(1)} µg/m³` : ''}
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="bandRange"
                    stroke="none"
                    fill="#3B82F6"
                    fillOpacity={0.12}
                    isAnimationActive={!reducedMotion}
                  />
                  <Line
                    type="monotone"
                    dataKey="usAqi"
                    stroke="#2563EB"
                    strokeWidth={2.5}
                    dot={false}
                    isAnimationActive={!reducedMotion}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-[#EAF3FF] bg-[#EAF3FF]/45 px-4 py-3 text-xs text-[#68748A] dark:border-[#24326B] dark:bg-[#192359]/45 dark:text-[#C9DFFF]/80">
            <strong>Illustrative modeled range (heuristic uncertainty estimate ±7% to ±25% expanding over 48–72h horizon).</strong> This is not a calibrated statistical confidence interval or official Copernicus CAMS ensemble spread.
          </div>
        </section>

        {/* Right 3 Window Summary Cards with thin bottom severity indicator bar */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-5">
          <div className="bc-card-hover flex flex-1 flex-col justify-between rounded-3xl border border-[#DCEBFF] bg-white p-5 shadow-[0_8px_24px_rgba(17,22,63,0.04)] dark:border-[#24326B] dark:bg-[#11163F]/95">
            <div>
              <p className="text-xs font-semibold text-[#11163F] dark:text-[#C9DFFF]">
                {data.trend.bestUpcomingTime ?? 'Best upcoming window'}
              </p>
              <h3 className="mt-1 font-display text-xl font-extrabold text-[#11163F] dark:text-white">
                {data.trend.bestUpcomingAqi !== null
                  ? `Best window · US AQI ${data.trend.bestUpcomingAqi}`
                  : 'Best window unavailable'}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#68748A] dark:text-[#C9DFFF]/75">
                Lowest modeled exposure window ahead for outdoor exercise or errands.
              </p>
            </div>
            <div
              className="mt-4 h-1 w-full rounded-full"
              style={{ backgroundColor: bestWindowCat?.accentHex ?? '#059669' }}
            />
          </div>

          <div className="bc-card-hover flex flex-1 flex-col justify-between rounded-3xl border border-[#DCEBFF] bg-white p-5 shadow-[0_8px_24px_rgba(17,22,63,0.04)] dark:border-[#24326B] dark:bg-[#11163F]/95">
            <div>
              <p className="text-xs font-semibold text-[#11163F] dark:text-[#C9DFFF]">
                Tomorrow {tomorrowOutlook ? `· ${tomorrowOutlook.dateLabel}` : '· Outlook'}
              </p>
              <h3 className="mt-1 font-display text-xl font-extrabold text-[#11163F] dark:text-white">
                {tomorrowOutlook
                  ? `${tomorrowOutlook.cat?.label ?? 'Outlook'} · ${tomorrowOutlook.minAqi}–${tomorrowOutlook.maxAqi}`
                  : 'Extended outlook unavailable'}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#68748A] dark:text-[#C9DFFF]/75">
                {tomorrowOutlook
                  ? `Average US AQI ${tomorrowOutlook.avgAqi}. Cleanest hour expected around ${tomorrowOutlook.bestHour}.`
                  : 'Additional multi-day hours are unavailable from the current response.'}
              </p>
            </div>
            <div
              className="mt-4 h-1 w-full rounded-full"
              style={{ backgroundColor: tomorrowOutlook?.cat?.accentHex ?? '#D97706' }}
            />
          </div>

          <div className="bc-card-hover flex flex-1 flex-col justify-between rounded-3xl border border-[#DCEBFF] bg-white p-5 shadow-[0_8px_24px_rgba(17,22,63,0.04)] dark:border-[#24326B] dark:bg-[#11163F]/95">
            <div>
              <p className="text-xs font-semibold text-[#11163F] dark:text-[#C9DFFF]">
                {data.trend.peakUpcomingTime ?? 'Peak exposure window'}
              </p>
              <h3 className="mt-1 font-display text-xl font-extrabold text-[#11163F] dark:text-white">
                {data.trend.peakUpcomingAqi !== null
                  ? `Watch · Peak US AQI ${data.trend.peakUpcomingAqi}`
                  : 'Peak risk unavailable'}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#68748A] dark:text-[#C9DFFF]/75">
                Higher particulate load expected; consider shifting strenuous exertion away from this block.
              </p>
            </div>
            <div
              className="mt-4 h-1 w-full rounded-full"
              style={{ backgroundColor: peakWindowCat?.accentHex ?? '#EA580C' }}
            />
          </div>
        </div>
      </div>

      {/* Pollutant Outlook 3-Card Row */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="bc-heading-enter font-display text-lg font-extrabold text-[#11163F] dark:text-white">
            Pollutant outlook
          </h2>
          <p className="text-xs text-[#68748A] dark:text-[#C9DFFF]/75">
            Near-term trend direction, not ground-station measurements
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="bc-card-hover rounded-3xl border border-[#DCEBFF] bg-white p-5 shadow-[0_8px_24px_rgba(17,22,63,0.04)] dark:border-[#24326B] dark:bg-[#11163F]/95">
            <p className="text-[11px] font-semibold tracking-wider text-[#68748A] uppercase dark:text-[#C9DFFF]/75">
              PM2.5
            </p>
            <h3 className="mt-1.5 font-display text-lg font-extrabold text-[#11163F] dark:text-white">
              {pm25OutlookText.headline}
            </h3>
            <p className="mt-1 text-xs text-[#68748A] dark:text-[#C9DFFF]/80">
              {pm25OutlookText.detail}
            </p>
          </div>

          <div className="bc-card-hover rounded-3xl border border-[#DCEBFF] bg-white p-5 shadow-[0_8px_24px_rgba(17,22,63,0.04)] dark:border-[#24326B] dark:bg-[#11163F]/95">
            <p className="text-[11px] font-semibold tracking-wider text-[#68748A] uppercase dark:text-[#C9DFFF]/75">
              O3 (Ozone)
            </p>
            <h3 className="mt-1.5 font-display text-lg font-extrabold text-[#11163F] dark:text-white">
              {o3OutlookText.headline}
            </h3>
            <p className="mt-1 text-xs text-[#68748A] dark:text-[#C9DFFF]/80">
              {o3OutlookText.detail}
            </p>
          </div>

          <div className="bc-card-hover rounded-3xl border border-[#DCEBFF] bg-white p-5 shadow-[0_8px_24px_rgba(17,22,63,0.04)] dark:border-[#24326B] dark:bg-[#11163F]/95">
            <p className="text-[11px] font-semibold tracking-wider text-[#68748A] uppercase dark:text-[#C9DFFF]/75">
              Wind
            </p>
            <h3 className="mt-1.5 font-display text-lg font-extrabold text-[#11163F] dark:text-white">
              {data.weather.windSpeedKmh !== null
                ? `${data.weather.windSpeedKmh >= 12 ? 'Active' : 'Light'} ${data.weather.windCompass ?? ''} flow`.trim()
                : 'Dispersion context'}
            </h3>
            <p className="mt-1 text-xs text-[#68748A] dark:text-[#C9DFFF]/80">
              {data.weather.windSpeedKmh !== null
                ? `Current wind ${data.weather.windSpeedKmh.toFixed(0)} km/h influencing pollutant dilution`
                : 'Wind speed telemetry unavailable'}
            </p>
          </div>
        </div>
      </section>

      {/* PM2.5 vs PM10 Trajectory */}
      <section className="bc-card-hover rounded-3xl border border-[#DCEBFF] bg-white p-6 shadow-[0_10px_30px_rgba(17,22,63,0.045)] dark:border-[#24326B] dark:bg-[#11163F]/95">
        <div>
          <h2 className="font-display text-lg font-extrabold text-[#11163F] dark:text-white">
            Fine vs Coarse Particulates: PM2.5 &amp; PM10
          </h2>
          <p className="text-xs text-[#68748A] dark:text-[#C9DFFF]/75">
            Hourly modeled concentrations in µg/m³ across the next 48 hours · Dashed guide at CPCB PM2.5 60 µg/m³
          </p>
        </div>

        <div className="mt-5 h-64 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={futurePoints.slice(0, 48)} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(104, 116, 138, 0.16)" vertical={false} />
              <XAxis
                dataKey="hourLabel"
                tick={{ fontSize: 11, fill: '#68748A' }}
                tickLine={false}
                axisLine={false}
                minTickGap={32}
              />
              <YAxis tick={{ fontSize: 11, fill: '#68748A' }} tickLine={false} axisLine={false} width={40} />
              <ReferenceLine y={60} stroke="#D97706" strokeDasharray="4 4" strokeOpacity={0.5} />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const pt = payload[0].payload as HourlyAirQualityPoint;
                  return (
                    <div className="rounded-2xl bg-[#11163F] px-3.5 py-2.5 text-xs text-white shadow-lg">
                      <p className="font-medium text-[#C9DFFF]">
                        {pt.hourLabel} · {pt.dateLabel}
                      </p>
                      <p className="mt-1 font-mono font-semibold text-amber-300">
                        PM2.5: {pt.pm2_5 !== null ? `${pt.pm2_5.toFixed(1)} µg/m³` : 'Unavailable'}
                      </p>
                      <p className="mt-0.5 font-mono font-semibold text-sky-300">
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
                strokeWidth={2.3}
                dot={false}
                isAnimationActive={!reducedMotion}
              />
              <Line
                type="monotone"
                dataKey="pm10"
                name="PM10 (µg/m³)"
                stroke="#2563EB"
                strokeWidth={2.3}
                dot={false}
                isAnimationActive={!reducedMotion}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Data Freshness & Forecast Limits (Matching Forecast Reference Bottom Cards) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-extrabold text-[#11163F] dark:text-white">
            Data freshness
          </h2>
          <span className="text-xs text-[#68748A] dark:text-[#C9DFFF]/75">
            Forecast limits made visible
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-dashed border-[#C9DFFF] bg-white/60 p-4 text-xs dark:border-[#24326B] dark:bg-[#11163F]/60">
            <p className="font-semibold text-[#11163F] dark:text-white">Forecast horizon</p>
            <p className="mt-1 leading-relaxed text-[#68748A] dark:text-[#C9DFFF]/80">
              {maxAvailableHours}-hour modeled window from Open-Meteo / Copernicus CAMS in local city time.
            </p>
          </div>
          <div className="rounded-2xl border border-dashed border-[#C9DFFF] bg-white/60 p-4 text-xs dark:border-[#24326B] dark:bg-[#11163F]/60">
            <p className="font-semibold text-[#11163F] dark:text-white">Source type</p>
            <p className="mt-1 leading-relaxed text-[#68748A] dark:text-[#C9DFFF]/80">
              Regional atmospheric grid forecast, kept distinct from ground monitoring-station observations.
            </p>
          </div>
          <div className="rounded-2xl border border-dashed border-[#C9DFFF] bg-white/60 p-4 text-xs dark:border-[#24326B] dark:bg-[#11163F]/60">
            <p className="font-semibold text-[#11163F] dark:text-white">Missing data handling</p>
            <p className="mt-1 leading-relaxed text-[#68748A] dark:text-[#C9DFFF]/80">
              Unavailable hours remain visibly empty on charts rather than interpolated into synthetic numbers.
            </p>
          </div>
        </div>
      </section>

      {/* Hourly Breakdown List (Mobile Cards + Desktop Table) */}
      <section className="rounded-3xl border border-[#DCEBFF] bg-white p-6 shadow-[0_10px_30px_rgba(17,22,63,0.045)] dark:border-[#24326B] dark:bg-[#11163F]/95">
        <h2 className="font-display text-lg font-extrabold text-[#11163F] dark:text-white">
          Next 24 Hours Breakdown
        </h2>

        <div className="mt-4 space-y-2.5 sm:hidden">
          {futurePoints.slice(0, 24).map((pt) => (
            <div
              key={pt.time}
              className="flex items-center justify-between rounded-2xl border border-[#DCEBFF] bg-[#EAF3FF]/45 px-3.5 py-3 dark:border-[#24326B] dark:bg-[#192359]/50"
            >
              <div>
                <p className="font-mono text-xs font-semibold text-[#11163F] dark:text-white">
                  {pt.hourLabel} · {pt.dateLabel}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-[#68748A] dark:text-[#C9DFFF]/75">
                  PM2.5 {pt.pm2_5 !== null ? `${pt.pm2_5.toFixed(1)}` : '—'} · Wind{' '}
                  {pt.windSpeedKmh !== null ? `${pt.windSpeedKmh.toFixed(0)} km/h` : '—'}
                </p>
              </div>
              <div className="text-right">
                <span className="font-mono text-base font-bold text-[#11163F] dark:text-white">
                  {pt.usAqi !== null ? Math.round(pt.usAqi) : '—'}
                </span>
                <span className="block text-[10px] text-[#68748A] dark:text-[#C9DFFF]/70">US AQI</span>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 hidden overflow-x-auto sm:block">
          <table className="w-full min-w-[540px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#DCEBFF] text-xs text-[#68748A] dark:border-[#24326B] dark:text-[#C9DFFF]/75">
                <th className="py-2.5 pr-4 font-semibold">Time</th>
                <th className="py-2.5 pr-4 font-semibold">US AQI</th>
                <th className="py-2.5 pr-4 font-semibold">PM2.5</th>
                <th className="py-2.5 pr-4 font-semibold">PM10</th>
                <th className="py-2.5 pr-4 font-semibold">Wind</th>
                <th className="py-2.5 font-semibold">Temp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAF3FF] dark:divide-[#24326B]">
              {futurePoints.slice(0, 24).map((pt) => (
                <tr key={pt.time} className="hover:bg-[#EAF3FF]/45 dark:hover:bg-[#192359]/45">
                  <td className="py-2.5 pr-4 font-mono text-xs text-[#11163F] dark:text-[#EAF3FF]">
                    {pt.hourLabel} · {pt.dateLabel}
                  </td>
                  <td className="py-2.5 pr-4 font-mono font-bold text-[#11163F] dark:text-white">
                    {pt.usAqi !== null ? Math.round(pt.usAqi) : '—'}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-[#68748A] dark:text-[#C9DFFF]/80">
                    {pt.pm2_5 !== null ? `${pt.pm2_5.toFixed(1)} µg/m³` : 'Unavailable'}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-[#68748A] dark:text-[#C9DFFF]/80">
                    {pt.pm10 !== null ? `${pt.pm10.toFixed(1)} µg/m³` : 'Unavailable'}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-[#68748A] dark:text-[#C9DFFF]/75">
                    {pt.windSpeedKmh !== null ? `${pt.windSpeedKmh.toFixed(0)} km/h` : '—'}
                  </td>
                  <td className="py-2.5 font-mono text-[#68748A] dark:text-[#C9DFFF]/75">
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
