import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { NormalizedAirQualityData } from '../../types/airQuality';
import type { ActivityIntensity, ActivityType, SensitivityGroup } from '../../types/decision';
import type { PlannedActivity } from '../../types/planner';
import { ACTIVITY_LABELS, SENSITIVITY_LABELS } from '../../services/decision/decisionEngine';
import {
  evaluatePlannedActivity,
  getDateKeyFromIso,
  getHourFromIso,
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
    (candidate.dayOffset === 0 || candidate.dayOffset === 1) &&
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

function getAqiBarColor(aqi: number | null): string {
  if (aqi === null) return 'bg-slate-200 dark:bg-slate-800';
  if (aqi <= 50) return 'bg-emerald-500';
  if (aqi <= 100) return 'bg-amber-500';
  if (aqi <= 150) return 'bg-orange-500';
  if (aqi <= 200) return 'bg-rose-500';
  return 'bg-red-700';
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
  const [dayOffset, setDayOffset] = useState<0 | 1>(0);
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

  const evaluations = useMemo(
    () => activities.map((act) => evaluatePlannedActivity(act, data, sensitivity)),
    [activities, data, sensitivity]
  );

  // Build visual 18-hour strip (5 AM – 10 PM) for the selected dayOffset using city-local ISO keys
  const dayHourlyStrip = useMemo(() => {
    const dateKeys = resolvePlannerDateKeys(data.hourly);
    const targetDateKey = dateKeys[dayOffset] ?? dateKeys[0];

    const slots = Array.from({ length: 18 }, (_, i) => i + 5);
    return slots.map((hr) => {
      const matching = targetDateKey
        ? data.hourly.find(
            (pt) => getDateKeyFromIso(pt.time) === targetDateKey && getHourFromIso(pt.time) === hr
          )
        : undefined;
      return {
        hour: hr,
        label: `${hr % 12 === 0 ? 12 : hr % 12}${hr >= 12 ? 'p' : 'a'}`,
        usAqi:
          matching?.usAqi !== undefined && matching.usAqi !== null
            ? Math.round(matching.usAqi)
            : null,
        pm25: matching?.pm2_5 ?? null,
      };
    });
  }, [data.hourly, dayOffset]);

  const cleanestSlotHour = useMemo(() => {
    const valid = dayHourlyStrip.filter((s) => s.usAqi !== null);
    if (valid.length === 0) return null;
    return valid.reduce((best, cur) => (cur.usAqi! < best.usAqi! ? cur : best)).hour;
  }, [dayHourlyStrip]);

  const selectedSlot = dayHourlyStrip.find((s) => s.hour === startHour);

  const maxBarAqi = useMemo(() => {
    const vals = dayHourlyStrip.map((s) => s.usAqi ?? 0);
    return Math.max(120, ...vals);
  }, [dayHourlyStrip]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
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

  const handleShiftWindow = (id: string, nextDayOffset: 0 | 1, nextStartHour: number) => {
    setActivities((prev) =>
      prev.map((a) =>
        a.id === id ? { ...a, dayOffset: nextDayOffset, startHour: nextStartHour } : a
      )
    );
  };

  return (
    <div className="space-y-6">
      {/* Open-Canvas Header */}
      <div className="flex flex-col gap-3 border-b border-slate-900/10 pb-5 dark:border-white/10 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-teal-700 dark:text-teal-300">
            Forecast-Matched Schedule · {data.location.name}
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-4xl">
            Plan My Day
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
            Spot the cleanest windows on {data.location.name}&apos;s hourly timeline and align outdoor exercise or commutes with lower exposure.
          </p>
        </div>

        <label className="block self-start sm:self-end">
          <span className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
            Sensitivity Profile
          </span>
          <select
            value={sensitivity}
            onChange={(e) => onChangeSensitivity(e.target.value as SensitivityGroup)}
            className="min-h-[42px] rounded-xl border border-slate-200 bg-white/90 px-3 text-sm font-medium text-slate-800 focus:border-teal-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
          >
            {(Object.keys(SENSITIVITY_LABELS) as SensitivityGroup[]).map((k) => (
              <option key={k} value={k}>
                {SENSITIVITY_LABELS[k]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Interactive 18-Hour Window Visual Strip */}
      <section
        aria-label="Hourly window selector"
        className="rounded-3xl border border-slate-200/85 bg-white/85 p-5 backdrop-blur-md dark:border-slate-800/85 dark:bg-slate-900/80 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                {dayOffset === 0 ? "Today's" : "Tomorrow's"} Hourly Windows (US AQI)
              </h2>
              {selectedSlot && (
                <span className="font-mono text-xs text-teal-700 dark:text-teal-300">
                  Selected {formatHour(selectedSlot.hour)} ·{' '}
                  {selectedSlot.usAqi !== null ? `US AQI ${selectedSlot.usAqi}` : 'Unavailable'}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tap any hour bar to prefill your activity start time
              {cleanestSlotHour !== null ? ` · Cleanest highlighted at ${formatHour(cleanestSlotHour)}` : ''}
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-950/60">
            <button
              type="button"
              onClick={() => setDayOffset(0)}
              className={`min-h-[32px] rounded-lg px-3 text-xs font-medium transition-colors ${
                dayOffset === 0
                  ? 'bg-slate-900 text-white shadow-xs dark:bg-teal-600 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setDayOffset(1)}
              className={`min-h-[32px] rounded-lg px-3 text-xs font-medium transition-colors ${
                dayOffset === 1
                  ? 'bg-slate-900 text-white shadow-xs dark:bg-teal-600 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Tomorrow
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-9 gap-1.5 sm:grid-cols-18">
          {dayHourlyStrip.map((slot) => {
            const isSelected = startHour === slot.hour;
            const isCleanest = cleanestSlotHour === slot.hour;
            const heightPct =
              slot.usAqi !== null ? Math.max(18, Math.round((slot.usAqi / maxBarAqi) * 100)) : 14;
            return (
              <button
                key={slot.hour}
                type="button"
                onClick={() => setStartHour(slot.hour)}
                title={`${formatHour(slot.hour)}: ${slot.usAqi !== null ? `US AQI ${slot.usAqi}` : 'Unavailable'}`}
                className={`group relative flex flex-col items-center rounded-xl px-0.5 py-2 transition-colors focus-visible:outline-2 focus-visible:outline-teal-600 ${
                  isSelected
                    ? 'bg-teal-50 ring-1 ring-teal-600 dark:bg-teal-950/40 dark:ring-teal-400'
                    : isCleanest
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/25'
                      : 'hover:bg-slate-100/80 dark:hover:bg-slate-800/50'
                }`}
              >
                <span className="font-mono text-[10px] text-slate-600 dark:text-slate-300">
                  {slot.usAqi ?? '—'}
                </span>
                <div className="mt-1.5 flex h-14 w-3 items-end rounded-full bg-slate-100 dark:bg-slate-800/80">
                  <div
                    className={`w-full rounded-full transition-all ${getAqiBarColor(slot.usAqi)}`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span
                  className={`mt-1.5 font-mono text-[10px] ${
                    isSelected
                      ? 'font-bold text-teal-700 dark:text-teal-300'
                      : isCleanest
                        ? 'font-semibold text-emerald-700 dark:text-emerald-300'
                        : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {slot.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Add Activity Form */}
      <form
        onSubmit={handleAdd}
        className="rounded-3xl border border-slate-200/85 bg-white/85 p-5 backdrop-blur-sm dark:border-slate-800/85 dark:bg-slate-900/80 sm:p-6"
      >
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
          Add Planned Activity
        </h2>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <label className="block lg:col-span-2">
            <span className="mb-1 block text-xs text-slate-500 dark:text-slate-400">
              Activity Type
            </span>
            <select
              value={activityType}
              onChange={(e) => setActivityType(e.target.value as ActivityType)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {(Object.keys(ACTIVITY_LABELS) as ActivityType[]).map((k) => (
                <option key={k} value={k}>
                  {ACTIVITY_LABELS[k]}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs text-slate-500 dark:text-slate-400">Day</span>
            <select
              value={dayOffset}
              onChange={(e) => setDayOffset(Number(e.target.value) as 0 | 1)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value={0}>Today</option>
              <option value={1}>Tomorrow</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs text-slate-500 dark:text-slate-400">
              Start Time
            </span>
            <select
              value={startHour}
              onChange={(e) => setStartHour(Number(e.target.value))}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {Array.from({ length: 18 }, (_, i) => i + 5).map((hr) => (
                <option key={hr} value={hr}>
                  {formatHour(hr)}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs text-slate-500 dark:text-slate-400">
              Intensity
            </span>
            <select
              value={intensity}
              onChange={(e) => setIntensity(e.target.value as ActivityIntensity)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="low">Low</option>
              <option value="moderate">Moderate</option>
              <option value="vigorous">Vigorous</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs text-slate-500 dark:text-slate-400">
              Duration
            </span>
            <select
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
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
            placeholder="Optional label (e.g. Lodhi Garden jog, School drop-off)…"
            className="h-11 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <button
            type="submit"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-teal-600 dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            <Plus className="h-4 w-4" />
            <span>Evaluate Activity</span>
          </button>
        </div>
      </form>

      {/* Evaluated Activities */}
      {evaluations.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white/80 p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-400">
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
                className="rounded-3xl border border-slate-200/85 bg-white/90 p-5 backdrop-blur-sm dark:border-slate-800/85 dark:bg-slate-900/85"
              >
                <div className="flex flex-col gap-3 border-b border-slate-200/75 pb-4 dark:border-slate-800 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>{ev.activity.dayOffset === 0 ? 'Today' : 'Tomorrow'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{formatHour(ev.activity.startHour)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{ev.activity.durationMinutes} min</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{ev.activity.intensity} intensity</span>
                    </div>
                    <h3 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                      {ev.activity.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-left sm:text-right">
                      <p className={`font-display text-sm font-bold ${outcomeColor}`}>
                        {ev.decision.outcome}
                      </p>
                      <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                        {ev.projectedPeakAqi !== null
                          ? `Peak US AQI ${ev.projectedPeakAqi}`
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
                      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-slate-800 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {ev.decision.recommendation}
                </p>

                {ev.betterWindow && (
                  <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-teal-200/80 bg-teal-50/75 p-3.5 dark:border-teal-900/60 dark:bg-teal-950/25 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-200">
                      <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-300" />
                      <span>
                        <strong className="font-semibold text-teal-800 dark:text-teal-300">
                          Cleaner forecast window:
                        </strong>{' '}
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
                      className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
                    >
                      <span>Shift to this time</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
