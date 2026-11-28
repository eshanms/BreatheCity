import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Home, Plus, Sparkles, Sun, Trash2 } from 'lucide-react';
import type { NormalizedAirQualityData } from '../../types/airQuality';
import type { ActivityIntensity, ActivityType, SensitivityGroup } from '../../types/decision';
import type { PlannedActivity, PlannerDayOffset } from '../../types/planner';
import {
  ACTIVITY_LABELS,
  SENSITIVITY_LABELS,
  evaluateActivityDecision,
} from '../../services/decision/decisionEngine';
import {
  evaluatePlannedActivity,
  getDateKeyFromIso,
  getHourFromIso,
  getRemainingFutureHoursForDate,
  resolvePlannerDateKeys,
} from '../../services/planner/plannerService';

const PLANNER_STORAGE_KEY = 'breathecity_planned_activities_v1';
const MAX_PLANNED_ACTIVITIES = 20;

const VALID_ACTIVITY_TYPES = new Set<ActivityType>(Object.keys(ACTIVITY_LABELS) as ActivityType[]);
const VALID_INTENSITIES = new Set<ActivityIntensity>(['low', 'moderate', 'vigorous']);

function isValidPlannedActivity(item: unknown): item is PlannedActivity {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Partial<PlannedActivity>;
  return (
    typeof candidate.id === 'string' &&
    candidate.id.length > 0 &&
    typeof candidate.title === 'string' &&
    candidate.title.trim().length > 0 &&
    typeof candidate.activityType === 'string' &&
    VALID_ACTIVITY_TYPES.has(candidate.activityType as ActivityType) &&
    typeof candidate.intensity === 'string' &&
    VALID_INTENSITIES.has(candidate.intensity as ActivityIntensity) &&
    (candidate.dayOffset === 0 || candidate.dayOffset === 1 || candidate.dayOffset === 2) &&
    typeof candidate.startHour === 'number' &&
    Number.isInteger(candidate.startHour) &&
    candidate.startHour >= 0 &&
    candidate.startHour <= 23 &&
    typeof candidate.durationMinutes === 'number' &&
    Number.isFinite(candidate.durationMinutes) &&
    candidate.durationMinutes > 0
  );
}

const DEFAULT_ACTIVITIES: PlannedActivity[] = [
  {
    id: 'act-morning-commute',
    title: 'Morning Commute',
    activityType: 'commute',
    intensity: 'low',
    dayOffset: 0,
    startHour: 9,
    durationMinutes: 45,
  },
  {
    id: 'act-evening-run',
    title: 'Evening Run',
    activityType: 'running',
    intensity: 'vigorous',
    dayOffset: 0,
    startHour: 18,
    durationMinutes: 45,
  },
];

function formatHour(h: number): string {
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:00 ${suffix}`;
}

function formatPlannerDayLabel(offset: PlannerDayOffset, dateKeys: string[]): string {
  if (offset === 0) return 'Today';
  if (offset === 1) return 'Tomorrow';
  const dateKey = dateKeys[2];
  if (dateKey && /^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    const [y, m, d] = dateKey.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
  }
  return 'Day +2';
}

function getAqiBarColor(aqi: number | null): string {
  if (aqi === null) return 'bg-[#DCEBFF] dark:bg-[#24326B]';
  if (aqi <= 50) return 'bg-[#059669]';
  if (aqi <= 100) return 'bg-[#D97706]';
  if (aqi <= 150) return 'bg-[#EA580C]';
  if (aqi <= 200) return 'bg-[#E11D48]';
  return 'bg-[#B91C1C]';
}

interface PlannerViewProps {
  data: NormalizedAirQualityData;
  sensitivity: SensitivityGroup;
  onChangeSensitivity: (sens: SensitivityGroup) => void;
}

export const PlannerView: React.FC<PlannerViewProps> = ({
  data,
  sensitivity,
  onChangeSensitivity,
}) => {
  const [activities, setActivities] = useState<PlannedActivity[]>(() => {
    try {
      const raw = localStorage.getItem(PLANNER_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          const valid = parsed.filter(isValidPlannedActivity).slice(-MAX_PLANNED_ACTIVITIES);
          if (valid.length > 0) return valid;
        }
      }
    } catch {
      // Fall back
    }
    return DEFAULT_ACTIVITIES;
  });

  const [activityType, setActivityType] = useState<ActivityType>('walking');
  const [intensity, setIntensity] = useState<ActivityIntensity>('moderate');
  const [dayOffset, setDayOffset] = useState<PlannerDayOffset>(0);
  const [startHour, setStartHour] = useState<number>(7);
  const [durationMinutes, setDurationMinutes] = useState<number>(45);
  const [customTitle, setCustomTitle] = useState<string>('');

  useEffect(() => {
    try {
      localStorage.setItem(
        PLANNER_STORAGE_KEY,
        JSON.stringify(activities.slice(-MAX_PLANNED_ACTIVITIES))
      );
    } catch {
      // Ignore
    }
  }, [activities]);

  const currentVerdict = useMemo(() => {
    const activeIdx = data.primaryAqi;
    return evaluateActivityDecision({
      aqiValue: activeIdx.value,
      aqiStandard: activeIdx.standard,
      pm25: data.pollutants.pm2_5.value,
      pm10: data.pollutants.pm10.value,
      no2: data.pollutants.no2.value,
      o3: data.pollutants.o3.value,
      so2: data.pollutants.so2.value,
      co: data.pollutants.co.value,
      dominantPollutant: data.dominantPollutant,
      freshness: data.provenance.freshness,
      dataType: data.provenance.dataType,
      activity: activityType,
      intensity,
      durationMinutes,
      sensitivity,
      windSpeedKmh: data.weather.windSpeedKmh,
      trendDirection: data.trend.direction,
    });
  }, [data, activityType, intensity, durationMinutes, sensitivity]);

  const evaluations = useMemo(
    () => activities.map((act) => evaluatePlannedActivity(act, data, sensitivity)),
    [activities, data, sensitivity]
  );

  const dateKeys = useMemo(() => resolvePlannerDateKeys(data.hourly), [data.hourly]);
  const hasDay2 =
    Boolean(dateKeys[2]) ||
    evaluations.some((ev) => ev.activity.dayOffset === 2 || ev.betterWindow?.dayOffset === 2);

  const dayHourlyStrip = useMemo(() => {
    const targetDateKey = dateKeys[dayOffset];
    const remainingFutureToday =
      dayOffset === 0 ? getRemainingFutureHoursForDate(data.hourly, targetDateKey) : [];

    const slots = Array.from({ length: 18 }, (_, i) => i + 5);
    return slots.map((hr) => {
      const matchingFuture = targetDateKey
        ? data.hourly.find(
            (pt) => pt.isFuture && getDateKeyFromIso(pt.time) === targetDateKey && getHourFromIso(pt.time) === hr
          )
        : undefined;
      const matchingAny = targetDateKey
        ? data.hourly.find(
            (pt) => getDateKeyFromIso(pt.time) === targetDateKey && getHourFromIso(pt.time) === hr
          )
        : undefined;
      const isPast =
        dayOffset === 0 &&
        data.hourly.length > 0 &&
        !matchingFuture &&
        (Boolean(matchingAny && !matchingAny.isFuture) ||
          remainingFutureToday.length === 0 ||
          hr < remainingFutureToday[0]);

      const slotDecision =
        matchingFuture
          ? evaluateActivityDecision({
              aqiValue: matchingFuture.usAqi,
              aqiStandard: 'US_AQI',
              pm25: matchingFuture.pm2_5,
              pm10: matchingFuture.pm10,
              no2: matchingFuture.no2,
              o3: matchingFuture.o3,
              so2: matchingFuture.so2,
              co: matchingFuture.co,
              dominantPollutant: null,
              freshness: data.provenance.freshness,
              dataType: 'forecast',
              evaluationContext: 'hourly_forecast',
              activity: activityType,
              intensity,
              durationMinutes,
              sensitivity,
              windSpeedKmh: matchingFuture.windSpeedKmh,
              trendDirection: 'steady',
            })
          : null;

      return {
        hour: hr,
        label: `${hr % 12 === 0 ? 12 : hr % 12}${hr >= 12 ? 'p' : 'a'}`,
        usAqi:
          matchingFuture?.usAqi !== undefined && matchingFuture.usAqi !== null
            ? Math.round(matchingFuture.usAqi)
            : null,
        pm25: matchingFuture?.pm2_5 ?? null,
        riskScore: slotDecision?.effectiveScore ?? null,
        outcome: slotDecision?.outcome ?? null,
        isPast,
      };
    });
  }, [data.hourly, data.provenance.freshness, dateKeys, dayOffset, activityType, intensity, durationMinutes, sensitivity]);

  const noRemainingTodayWindows =
    dayOffset === 0 && data.hourly.length > 0 && dayHourlyStrip.every((s) => s.isPast);

  // Auto-advance startHour to the first upcoming Today slot so users cannot submit elapsed hours
  useEffect(() => {
    if (dayOffset !== 0) return;
    const currentSlot = dayHourlyStrip.find((s) => s.hour === startHour);
    if (currentSlot && !currentSlot.isPast) return;
    const firstAvailable =
      dayHourlyStrip.find((s) => !s.isPast && s.usAqi !== null) ??
      dayHourlyStrip.find((s) => !s.isPast);
    if (firstAvailable && firstAvailable.hour !== startHour) {
      setStartHour(firstAvailable.hour);
    }
  }, [dayOffset, dayHourlyStrip, startHour]);

  // Dynamically summarize 4 natural time blocks using worst hourly multi-pollutant risk (preventing spike masking)
  const dailyWindowCards = useMemo(() => {
    const blocks = [
      { id: 'morning', timeRange: '06:00–09:00', hours: [6, 7, 8, 9], desc: 'Walking, mobility, low-intensity errands.' },
      { id: 'midday', timeRange: '12:00–17:00', hours: [12, 13, 14, 15, 16, 17], desc: 'Short outdoor tasks; watch ozone and traffic.' },
      { id: 'evening', timeRange: '18:00–21:00', hours: [18, 19, 20, 21], desc: 'Longer walk or training if dispersion improves.' },
      { id: 'night', timeRange: 'Late night', hours: [22], desc: 'Lower boundary mixing near traffic corridors.' },
    ];
    return blocks.map((b) => {
      const blockSlots = dayHourlyStrip.filter((s) => b.hours.includes(s.hour));
      const matchingAqi = blockSlots.filter((s) => !s.isPast && s.usAqi !== null);
      const matchingRisk = blockSlots.filter((s) => !s.isPast && s.riskScore !== null);
      const blockPassed = blockSlots.length > 0 && blockSlots.every((s) => s.isPast);
      const avg =
        matchingAqi.length > 0
          ? Math.round(matchingAqi.reduce((acc, s) => acc + s.usAqi!, 0) / matchingAqi.length)
          : null;
      const peakRisk =
        matchingRisk.length > 0
          ? Math.max(...matchingRisk.map((s) => s.riskScore!))
          : null;
      const barHex =
        peakRisk === null
          ? '#94A3B8'
          : peakRisk <= 75
            ? '#059669'
            : peakRisk <= 135
              ? '#D97706'
              : peakRisk <= 215
                ? '#EA580C'
                : '#E11D48';
      const statusLabel =
        peakRisk === null
          ? blockPassed
            ? 'Passed'
            : 'No feed'
          : peakRisk <= 75
            ? 'Good fit'
            : peakRisk <= 135
              ? 'Use caution'
              : peakRisk <= 215
                ? 'Limit effort'
                : 'Avoid outdoor';
      const title =
        peakRisk === null
          ? blockPassed
            ? 'Window passed'
            : 'Forecast unavailable'
          : peakRisk <= 75
            ? 'Clean outdoor window'
            : peakRisk <= 135
              ? 'Keep it light'
              : peakRisk <= 215
                ? 'Reduce exposure'
                : 'Move indoors';
      return {
        ...b,
        avg,
        barHex,
        statusLabel,
        title,
      };
    });
  }, [dayHourlyStrip]);

  const cleanestSlotHour = useMemo(() => {
    const valid = dayHourlyStrip.filter((s) => !s.isPast && s.riskScore !== null && s.outcome !== 'POSTPONE');
    if (valid.length === 0) return null;
    return valid.reduce((best, cur) => {
      if (cur.riskScore! !== best.riskScore!) {
        return cur.riskScore! < best.riskScore! ? cur : best;
      }
      return (cur.usAqi ?? Infinity) < (best.usAqi ?? Infinity) ? cur : best;
    }).hour;
  }, [dayHourlyStrip]);

  const selectedSlot = dayHourlyStrip.find((s) => s.hour === startHour);

  const maxBarAqi = useMemo(() => {
    const vals = dayHourlyStrip.map((s) => s.usAqi ?? 0);
    return Math.max(120, ...vals);
  }, [dayHourlyStrip]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (noRemainingTodayWindows) return;
    const newItem: PlannedActivity = {
      id: `act-${Date.now()}`,
      title: (customTitle.trim() || ACTIVITY_LABELS[activityType]).slice(0, 80),
      activityType,
      intensity,
      dayOffset,
      startHour,
      durationMinutes,
    };
    setActivities((prev) => [...prev, newItem].slice(-MAX_PLANNED_ACTIVITIES));
    setCustomTitle('');
  };

  const handleRemove = (id: string) => {
    setActivities((prev) => prev.filter((a) => a.id !== id));
  };

  const handleShiftWindow = (id: string, nextDayOffset: PlannerDayOffset, nextStartHour: number) => {
    setActivities((prev) =>
      prev.map((a) =>
        a.id === id ? { ...a, dayOffset: nextDayOffset, startHour: nextStartHour } : a
      )
    );
  };

  return (
    <div className="space-y-7">
      {/* Breadcrumb + Header */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <p className="font-medium text-[#68748A] dark:text-[#C9DFFF]/75">
            Plan My Day / <span className="font-semibold text-[#11163F] dark:text-white">Activity windows</span>
          </p>
          <span className="bc-badge-enter rounded-full border border-[#C9DFFF] bg-white/85 px-3 py-1 text-[11px] font-medium text-[#68748A] dark:border-[#24326B] dark:bg-[#11163F] dark:text-[#C9DFFF]/80">
            Deterministic engine schedule
          </span>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="bc-title-enter font-display text-3xl font-extrabold tracking-tight text-[#11163F] dark:text-white sm:text-4xl">
              A better day, around the air.
            </h1>
            <p className="mt-1 text-sm text-[#68748A] dark:text-[#C9DFFF]/80">
              Plan movement, errands, and recovery around the hourly conditions in {data.location.name}.
            </p>
          </div>

          <label className="block self-start sm:self-end">
            <span className="sr-only">Sensitivity Profile</span>
            <select
              value={sensitivity}
              onChange={(e) => onChangeSensitivity(e.target.value as SensitivityGroup)}
              aria-label="Sensitivity profile"
              className="bc-input min-h-[40px] rounded-full border border-[#C9DFFF] bg-white px-4 text-xs font-semibold text-[#11163F] shadow-xs focus:border-[#2563EB] focus:outline-none dark:border-[#24326B] dark:bg-[#11163F] dark:text-white"
            >
              {(Object.keys(SENSITIVITY_LABELS) as SensitivityGroup[]).map((k) => (
                <option key={k} value={k}>
                  {SENSITIVITY_LABELS[k]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Deterministic Engine Verdict Hero Card */}
      <section className="bc-card-hover rounded-3xl border border-[#DCEBFF] bg-white p-6 shadow-[0_10px_30px_rgba(17,22,63,0.045)] dark:border-[#24326B] dark:bg-[#11163F]/95">
        <p className="text-[11px] font-semibold tracking-[0.1em] text-[#2563EB] uppercase dark:text-[#93C5FD]">
          {data.location.name} · Deterministic Engine Output
        </p>
        <h2
          key={currentVerdict.outcome}
          className="bc-value-pop mt-1 font-display text-2xl font-extrabold text-[#11163F] dark:text-white"
        >
          {currentVerdict.headline}
        </h2>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#68748A] dark:text-[#C9DFFF]/80">
          {currentVerdict.recommendation}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2.5 text-xs">
          <span className="inline-flex items-center gap-2 font-semibold text-[#11163F] dark:text-white">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                currentVerdict.outcome === 'GO'
                  ? 'bg-emerald-500'
                  : currentVerdict.outcome === 'CAUTION'
                    ? 'bg-amber-500'
                    : currentVerdict.outcome === 'MODIFY'
                      ? 'bg-orange-500'
                      : 'bg-rose-600'
              }`}
            />
            <span>
              {currentVerdict.outcome} · {currentVerdict.adjustments[0] ?? 'Check cleaner window below'}
            </span>
          </span>
          <span className="rounded-full border border-[#DCEBFF] bg-[#EAF3FF]/60 px-3 py-1 text-[11px] font-medium text-[#68748A] dark:border-[#24326B] dark:bg-[#192359] dark:text-[#C9DFFF]/80">
            {SENSITIVITY_LABELS[sensitivity]}
          </span>
        </div>
      </section>

      {/* Today's 4 Time-Block Window Cards (Matching plan-day reference) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="bc-heading-enter font-display text-lg font-extrabold text-[#11163F] dark:text-white">
            Today&apos;s windows
          </h2>
          <span className="text-xs text-[#68748A] dark:text-[#C9DFFF]/75">
            Modeled timeline · local city time
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {dailyWindowCards.map((card) => (
            <div
              key={card.id}
              className="bc-card-hover relative overflow-hidden rounded-3xl border border-[#DCEBFF] bg-white p-5 shadow-[0_8px_24px_rgba(17,22,63,0.04)] dark:border-[#24326B] dark:bg-[#11163F]/95"
            >
              <div
                className="absolute inset-x-0 top-0 h-[3px]"
                style={{ backgroundColor: card.barHex }}
                aria-hidden="true"
              />
              <p className="font-display text-base font-extrabold text-[#11163F] dark:text-white">
                {card.timeRange}
              </p>
              <p className="mt-2 text-xs font-bold text-[#11163F] dark:text-[#C9DFFF]">
                {card.title}
                {card.avg !== null ? ` · US AQI ${card.avg}` : ''}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#68748A] dark:text-[#C9DFFF]/75">
                {card.desc}
              </p>
              <span className="mt-4 inline-block rounded-full border border-[#DCEBFF] bg-[#EAF3FF]/60 px-3 py-1 text-[11px] font-medium text-[#68748A] dark:border-[#24326B] dark:bg-[#192359] dark:text-[#C9DFFF]">
                {card.statusLabel}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive 18-Hour Window Visual Strip + Activity Planner */}
      <section
        aria-label="Hourly window selector"
        className="rounded-3xl border border-[#DCEBFF] bg-white p-6 shadow-[0_10px_30px_rgba(17,22,63,0.045)] dark:border-[#24326B] dark:bg-[#11163F]/95"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="bc-heading-enter font-display text-base font-extrabold text-[#11163F] dark:text-white">
                {dayOffset === 0
                  ? "Today's"
                  : dayOffset === 1
                    ? "Tomorrow's"
                    : `${formatPlannerDayLabel(2, dateKeys)}'s`}{' '}
                Hourly Windows (US AQI)
              </h2>
              {selectedSlot && !selectedSlot.isPast && (
                <span className="font-mono text-xs font-semibold text-[#2563EB] dark:text-[#93C5FD]">
                  Selected {formatHour(selectedSlot.hour)} ·{' '}
                  {selectedSlot.usAqi !== null ? `US AQI ${selectedSlot.usAqi}` : 'Unavailable'}
                </span>
              )}
            </div>
            <p className="text-xs text-[#68748A] dark:text-[#C9DFFF]/75">
              Tap any upcoming hour bar to prefill your activity start time
              {cleanestSlotHour !== null ? ` · Cleanest highlighted at ${formatHour(cleanestSlotHour)}` : ''}
            </p>
          </div>
          <div className="inline-flex rounded-full border border-[#DCEBFF] bg-[#EAF3FF]/75 p-1 dark:border-[#24326B] dark:bg-[#192359]">
            <button
              type="button"
              onClick={() => setDayOffset(0)}
              className={`bc-tab min-h-[30px] rounded-full px-3.5 text-xs font-semibold ${
                dayOffset === 0
                  ? 'bg-[#11163F] text-white dark:bg-[#EAF3FF] dark:text-[#11163F]'
                  : 'text-[#68748A] hover:text-[#11163F] dark:text-[#C9DFFF]/75'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setDayOffset(1)}
              className={`bc-tab min-h-[30px] rounded-full px-3.5 text-xs font-semibold ${
                dayOffset === 1
                  ? 'bg-[#11163F] text-white dark:bg-[#EAF3FF] dark:text-[#11163F]'
                  : 'text-[#68748A] hover:text-[#11163F] dark:text-[#C9DFFF]/75'
              }`}
            >
              Tomorrow
            </button>
            {hasDay2 && (
              <button
                type="button"
                onClick={() => setDayOffset(2)}
                className={`bc-tab min-h-[30px] rounded-full px-3.5 text-xs font-semibold ${
                  dayOffset === 2
                    ? 'bg-[#11163F] text-white dark:bg-[#EAF3FF] dark:text-[#11163F]'
                    : 'text-[#68748A] hover:text-[#11163F] dark:text-[#C9DFFF]/75'
                }`}
              >
                {formatPlannerDayLabel(2, dateKeys)}
              </button>
            )}
          </div>
        </div>

        {noRemainingTodayWindows && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DCEBFF] bg-[#EAF3FF]/60 px-4 py-2.5 text-xs text-[#68748A] dark:border-[#24326B] dark:bg-[#192359]/60 dark:text-[#C9DFFF]/85">
            <span>
              No future activity windows remain today in {data.location.name}&apos;s local time.
            </span>
            <button
              type="button"
              onClick={() => setDayOffset(1)}
              className="font-semibold text-[#2563EB] hover:underline dark:text-[#93C5FD]"
            >
              Switch to Tomorrow
            </button>
          </div>
        )}

        <div className="mt-5 grid grid-cols-9 gap-1.5 sm:grid-cols-18">
          {dayHourlyStrip.map((slot) => {
            const isSelected = !slot.isPast && startHour === slot.hour;
            const isCleanest = !slot.isPast && cleanestSlotHour === slot.hour;
            const heightPct =
              slot.usAqi !== null ? Math.max(18, Math.round((slot.usAqi / maxBarAqi) * 100)) : 14;
            return (
              <button
                key={slot.hour}
                type="button"
                disabled={slot.isPast}
                onClick={() => setStartHour(slot.hour)}
                title={
                  slot.isPast
                    ? `${formatHour(slot.hour)}: Window already passed`
                    : `${formatHour(slot.hour)}: ${slot.usAqi !== null ? `US AQI ${slot.usAqi}` : 'Unavailable'}`
                }
                className={`group relative flex flex-col items-center rounded-xl px-0.5 py-2 transition-colors focus-visible:outline-2 focus-visible:outline-[#11163F] ${
                  slot.isPast
                    ? 'cursor-not-allowed opacity-40'
                    : isSelected
                      ? 'bg-[#DCEBFF] ring-1 ring-[#11163F] dark:bg-[#192359] dark:ring-[#93C5FD]'
                      : isCleanest
                        ? 'bg-emerald-50 dark:bg-emerald-950/25'
                        : 'hover:bg-[#EAF3FF] dark:hover:bg-[#192359]/50'
                }`}
              >
                <span className="font-mono text-[10px] text-[#68748A] dark:text-[#C9DFFF]/80">
                  {slot.usAqi ?? '—'}
                </span>
                <div className="mt-1.5 flex h-14 w-3 items-end rounded-full bg-[#EAF3FF] dark:bg-[#192359]">
                  <div
                    className={`w-full origin-bottom rounded-full transition-all duration-200 group-hover:scale-y-105 ${getAqiBarColor(slot.usAqi)}`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span
                  className={`mt-1.5 font-mono text-[10px] ${
                    isSelected
                      ? 'font-bold text-[#11163F] dark:text-white'
                      : isCleanest
                        ? 'font-semibold text-emerald-700 dark:text-emerald-300'
                        : 'text-[#68748A] dark:text-[#C9DFFF]/70'
                  }`}
                >
                  {slot.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Add Planned Activity Form */}
      <form
        onSubmit={handleAdd}
        className="rounded-3xl border border-[#DCEBFF] bg-white p-6 shadow-[0_10px_30px_rgba(17,22,63,0.045)] dark:border-[#24326B] dark:bg-[#11163F]/95"
      >
        <h2 className="bc-heading-enter font-display text-base font-extrabold text-[#11163F] dark:text-white">
          Evaluate a Custom Activity Window
        </h2>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <label className="block lg:col-span-2">
            <span className="mb-1 block text-xs font-medium text-[#68748A] dark:text-[#C9DFFF]/75">
              Activity Type
            </span>
            <select
              value={activityType}
              onChange={(e) => setActivityType(e.target.value as ActivityType)}
              className="bc-input h-11 w-full rounded-2xl border border-[#DCEBFF] bg-[#EAF3FF]/45 px-3 text-sm text-[#11163F] focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-[#24326B] dark:bg-[#192359] dark:text-white"
            >
              {(Object.keys(ACTIVITY_LABELS) as ActivityType[]).map((k) => (
                <option key={k} value={k}>
                  {ACTIVITY_LABELS[k]}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[#68748A] dark:text-[#C9DFFF]/75">Day</span>
            <select
              value={dayOffset}
              onChange={(e) => setDayOffset(Number(e.target.value) as PlannerDayOffset)}
              className="h-11 w-full rounded-2xl border border-[#DCEBFF] bg-[#EAF3FF]/45 px-3 text-sm text-[#11163F] focus:border-[#11163F] focus:bg-white focus:outline-none dark:border-[#24326B] dark:bg-[#192359] dark:text-white"
            >
              <option value={0}>Today</option>
              <option value={1}>Tomorrow</option>
              {hasDay2 && <option value={2}>{formatPlannerDayLabel(2, dateKeys)}</option>}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[#68748A] dark:text-[#C9DFFF]/75">
              Start Time
            </span>
            <select
              value={startHour}
              onChange={(e) => setStartHour(Number(e.target.value))}
              className="h-11 w-full rounded-2xl border border-[#DCEBFF] bg-[#EAF3FF]/45 px-3 text-sm text-[#11163F] focus:border-[#11163F] focus:bg-white focus:outline-none dark:border-[#24326B] dark:bg-[#192359] dark:text-white"
            >
              {dayHourlyStrip.map((slot) => (
                <option key={slot.hour} value={slot.hour} disabled={slot.isPast}>
                  {formatHour(slot.hour)}
                  {slot.isPast ? ' (Passed)' : ''}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[#68748A] dark:text-[#C9DFFF]/75">
              Intensity
            </span>
            <select
              value={intensity}
              onChange={(e) => setIntensity(e.target.value as ActivityIntensity)}
              className="h-11 w-full rounded-2xl border border-[#DCEBFF] bg-[#EAF3FF]/45 px-3 text-sm text-[#11163F] focus:border-[#11163F] focus:bg-white focus:outline-none dark:border-[#24326B] dark:bg-[#192359] dark:text-white"
            >
              <option value="low">Low</option>
              <option value="moderate">Moderate</option>
              <option value="vigorous">Vigorous</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[#68748A] dark:text-[#C9DFFF]/75">
              Duration
            </span>
            <select
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className="h-11 w-full rounded-2xl border border-[#DCEBFF] bg-[#EAF3FF]/45 px-3 text-sm text-[#11163F] focus:border-[#11163F] focus:bg-white focus:outline-none dark:border-[#24326B] dark:bg-[#192359] dark:text-white"
            >
              <option value={20}>20 min</option>
              <option value={30}>30 min</option>
              <option value={45}>45 min</option>
              <option value={60}>60 min</option>
              <option value={90}>90 min</option>
              <option value={120}>120 min</option>
            </select>
          </label>
        </div>

        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="text"
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
            placeholder="Optional label (e.g. Cubbon Park jog, School drop-off)…"
            className="bc-input h-11 flex-1 rounded-2xl border border-[#DCEBFF] bg-[#EAF3FF]/45 px-4 text-sm text-[#11163F] placeholder:text-[#68748A] focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-[#24326B] dark:bg-[#192359] dark:text-white"
          />
          <button
            type="submit"
            disabled={noRemainingTodayWindows}
            className="bc-btn-primary inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#11163F] px-6 py-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#11163F] dark:bg-[#EAF3FF] dark:text-[#11163F]"
          >
            <Plus className="h-4 w-4" />
            <span>Evaluate Activity</span>
          </button>
        </div>
      </form>

      {/* Evaluated Activities */}
      {evaluations.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#C9DFFF] bg-white/75 p-8 text-center text-sm text-[#68748A] dark:border-[#24326B] dark:bg-[#11163F]/75 dark:text-[#C9DFFF]/75">
          No activities planned yet. Add an activity above to evaluate it against {data.location.name}&apos;s hourly forecast.
        </div>
      ) : (
        <div className="space-y-4">
          {evaluations.map((ev) => {
            const outcomeColor =
              ev.decision.outcome === 'GO'
                ? 'text-emerald-700 dark:text-emerald-300'
                : ev.decision.outcome === 'CAUTION'
                  ? 'text-amber-700 dark:text-amber-300'
                  : ev.decision.outcome === 'MODIFY'
                    ? 'text-orange-700 dark:text-orange-300'
                    : 'text-rose-700 dark:text-rose-300';

            return (
              <div
                key={ev.activity.id}
                className="bc-card-hover animate-view-enter rounded-3xl border border-[#DCEBFF] bg-white p-5 shadow-[0_8px_24px_rgba(17,22,63,0.04)] dark:border-[#24326B] dark:bg-[#11163F]/95"
              >
                <div className="flex flex-col gap-3 border-b border-[#EAF3FF] pb-4 dark:border-[#24326B] sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#68748A] dark:text-[#C9DFFF]/75">
                      <span>{formatPlannerDayLabel(ev.activity.dayOffset, dateKeys)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{formatHour(ev.activity.startHour)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{ev.activity.durationMinutes} min</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{ev.activity.intensity} intensity</span>
                    </div>
                    <h3 className="mt-1 font-display text-lg font-extrabold text-[#11163F] dark:text-white">
                      {ev.activity.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-left sm:text-right">
                      <p className={`font-display text-sm font-extrabold ${outcomeColor}`}>
                        {ev.decision.outcome}
                      </p>
                      <p className="font-mono text-xs text-[#68748A] dark:text-[#C9DFFF]/75">
                        {ev.projectedPeakAqi !== null
                          ? `Peak US AQI ${ev.projectedPeakAqi}`
                          : ev.unavailableReason === 'passed_today' ||
                              ev.unavailableReason === 'no_future_today'
                            ? 'Window passed'
                            : 'Forecast unavailable'}
                        {ev.projectedAvgPm25 !== null
                          ? ` · PM2.5 ${ev.projectedAvgPm25} µg/m³`
                          : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemove(ev.activity.id)}
                      aria-label={`Remove ${ev.activity.title}`}
                      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#68748A] transition-colors hover:bg-[#EAF3FF] hover:text-rose-600 dark:hover:bg-[#192359] dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-[#68748A] dark:text-[#C9DFFF]/85">
                  {ev.decision.recommendation}
                </p>

                {ev.betterWindow && (
                  <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-[#C9DFFF] bg-[#EAF3FF]/65 p-3.5 dark:border-[#24326B] dark:bg-[#192359]/60 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-2 text-xs text-[#11163F] dark:text-[#EAF3FF]">
                      <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563EB] dark:text-[#93C5FD]" />
                      <span>
                        <strong className="font-semibold">Cleaner forecast window:</strong>{' '}
                        {ev.betterWindow.timeLabel} — projected US AQI{' '}
                        <span className="font-mono font-semibold">
                          {ev.betterWindow.projectedAqi}
                        </span>{' '}
                        ({ev.betterWindow.outcome})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleShiftWindow(
                          ev.activity.id,
                          ev.betterWindow!.dayOffset,
                          ev.betterWindow!.startHour
                        )
                      }
                      className="bc-btn-primary group inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-full bg-[#11163F] px-4 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 dark:bg-[#EAF3FF] dark:text-[#11163F]"
                    >
                      <span>Shift to this time</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Activity Guidance + Practical Alternatives (Matching plan-day reference bottom sections) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="bc-heading-enter font-display text-lg font-extrabold text-[#11163F] dark:text-white">
            Activity guidance &amp; lower-exposure swaps
          </h2>
          <span className="text-xs text-[#68748A] dark:text-[#C9DFFF]/75">
            Practical everyday options
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="bc-card-hover rounded-3xl border border-[#DCEBFF] bg-white p-5 shadow-[0_8px_24px_rgba(17,22,63,0.04)] dark:border-[#24326B] dark:bg-[#11163F]/95">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#11163F] dark:bg-[#192359] dark:text-[#93C5FD]">
                <Home className="h-4 w-4" />
              </div>
              <h3 className="font-display text-sm font-extrabold text-[#11163F] dark:text-white">
                Indoor training
              </h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#68748A] dark:text-[#C9DFFF]/80">
              Shorter intervals indoors with filtered circulation if outdoor peak hours exceed your comfort threshold.
            </p>
          </div>

          <div className="bc-card-hover rounded-3xl border border-[#DCEBFF] bg-white p-5 shadow-[0_8px_24px_rgba(17,22,63,0.04)] dark:border-[#24326B] dark:bg-[#11163F]/95">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#11163F] dark:bg-[#192359] dark:text-[#93C5FD]">
                <ArrowRight className="h-4 w-4" />
              </div>
              <h3 className="font-display text-sm font-extrabold text-[#11163F] dark:text-white">
                Quieter green route
              </h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#68748A] dark:text-[#C9DFFF]/80">
              Move commutes or walks one or two streets away from major arterial intersections to cut NO2 and brake dust.
            </p>
          </div>

          <div className="bc-card-hover rounded-3xl border border-[#DCEBFF] bg-white p-5 shadow-[0_8px_24px_rgba(17,22,63,0.04)] dark:border-[#24326B] dark:bg-[#11163F]/95">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#11163F] dark:bg-[#192359] dark:text-[#93C5FD]">
                <Sun className="h-4 w-4" />
              </div>
              <h3 className="font-display text-sm font-extrabold text-[#11163F] dark:text-white">
                Timing flexibility
              </h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#68748A] dark:text-[#C9DFFF]/80">
              Use the highlighted green hours above whenever possible—airshed concentration swings strongly by time of day.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
