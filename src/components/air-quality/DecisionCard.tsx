import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, PauseCircle, ShieldAlert } from 'lucide-react';
import type { TrendSummary } from '../../types/airQuality';
import type { ActivityType, DecisionOutcome, DecisionResult, SensitivityGroup } from '../../types/decision';
import { ACTIVITY_LABELS, SENSITIVITY_LABELS } from '../../services/decision/decisionEngine';

interface DecisionCardProps {
  decision: DecisionResult;
  activity: ActivityType;
  sensitivity: SensitivityGroup;
  onChangeActivity: (act: ActivityType) => void;
  onChangeSensitivity: (sens: SensitivityGroup) => void;
  trend?: TrendSummary;
}

const OUTCOME_STYLES: Record<
  DecisionOutcome,
  {
    badge: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    textClass: string;
    surfaceClass: string;
  }
> = {
  GO: {
    badge: 'GO',
    label: 'Lower Risk',
    icon: CheckCircle2,
    textClass: 'text-emerald-700 dark:text-emerald-300',
    surfaceClass:
      'border-emerald-200/90 bg-emerald-50/85 dark:border-emerald-800/60 dark:bg-emerald-950/35',
  },
  CAUTION: {
    badge: 'CAUTION',
    label: 'Monitor Exposure',
    icon: AlertTriangle,
    textClass: 'text-amber-700 dark:text-amber-300',
    surfaceClass:
      'border-amber-200/90 bg-amber-50/85 dark:border-amber-800/60 dark:bg-amber-950/35',
  },
  MODIFY: {
    badge: 'MODIFY',
    label: 'Reduce Intensity or Mask Up',
    icon: ShieldAlert,
    textClass: 'text-orange-700 dark:text-orange-300',
    surfaceClass:
      'border-orange-200/90 bg-orange-50/85 dark:border-orange-800/60 dark:bg-orange-950/35',
  },
  POSTPONE: {
    badge: 'POSTPONE',
    label: 'Move Indoors or Reschedule',
    icon: PauseCircle,
    textClass: 'text-rose-700 dark:text-rose-300',
    surfaceClass: 'border-rose-200/90 bg-rose-50/85 dark:border-rose-800/60 dark:bg-rose-950/35',
  },
};

export const DecisionCard: React.FC<DecisionCardProps> = ({
  decision,
  activity,
  sensitivity,
  onChangeActivity,
  onChangeSensitivity,
  trend,
}) => {
  const style = OUTCOME_STYLES[decision.outcome];
  const Icon = style.icon;

  return (
    <section
      aria-labelledby="decision-heading"
      className="flex flex-col justify-between rounded-3xl border border-slate-200/85 bg-white/85 p-5 shadow-sm backdrop-blur-md dark:border-slate-800/85 dark:bg-slate-900/80 sm:p-6"
    >
      <div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-medium text-teal-700 dark:text-teal-300">
              Decision Engine
            </p>
            <h2
              id="decision-heading"
              className="mt-0.5 font-display text-lg font-bold text-slate-900 dark:text-slate-50"
            >
              What should I do now?
            </h2>
          </div>

          <label className="block shrink-0">
            <span className="sr-only">Sensitivity group</span>
            <select
              value={sensitivity}
              onChange={(e) => onChangeSensitivity(e.target.value as SensitivityGroup)}
              aria-label="Sensitivity group"
              className="min-h-[36px] w-full rounded-xl border border-slate-200 bg-slate-50/90 px-2.5 text-xs font-medium text-slate-800 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 sm:w-44"
            >
              {(Object.keys(SENSITIVITY_LABELS) as SensitivityGroup[]).map((key) => (
                <option key={key} value={key}>
                  {SENSITIVITY_LABELS[key]}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Interactive Activity Selector */}
        <div className="mt-3.5 flex flex-wrap gap-1.5" role="group" aria-label="Select planned activity">
          {(Object.keys(ACTIVITY_LABELS) as ActivityType[]).map((key) => {
            const active = activity === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onChangeActivity(key)}
                aria-pressed={active}
                className={`min-h-[34px] rounded-xl border px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-teal-600 ${
                  active
                    ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-500 dark:bg-teal-600'
                    : 'border-slate-200 bg-slate-50/80 text-slate-700 hover:border-slate-300 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {ACTIVITY_LABELS[key]}
              </button>
            );
          })}
        </div>

        {/* Signature Verdict Surface */}
        <div className={`mt-4 rounded-2xl border p-4 ${style.surfaceClass}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Icon className={`h-5 w-5 shrink-0 ${style.textClass}`} />
              <span className={`font-display text-sm font-bold tracking-wide ${style.textClass}`}>
                {style.badge} — {style.label}
              </span>
            </div>
          </div>

          <h3 className="mt-2 font-display text-base font-semibold text-slate-900 dark:text-slate-50">
            {decision.headline}
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
            {decision.recommendation}
          </p>

          {trend?.bestUpcomingTime && trend.bestUpcomingAqi !== null && (
            <div className="mt-3 flex items-start gap-2 border-t border-slate-900/10 pt-2.5 text-xs text-slate-700 dark:border-white/10 dark:text-slate-200">
              <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-300" />
              <span>
                <strong className="font-semibold">Cleaner window:</strong>{' '}
                <span className="font-mono font-semibold">{trend.bestUpcomingTime}</span> (US AQI{' '}
                <span className="font-mono font-semibold">{trend.bestUpcomingAqi}</span>)
              </span>
            </div>
          )}
        </div>

        {/* Compact Action & Factor Lists */}
        <div className="mt-4 space-y-3 text-xs">
          <div>
            <p className="font-semibold text-slate-500 dark:text-slate-400">Driving factors</p>
            <ul className="mt-1 space-y-1 text-slate-700 dark:text-slate-300">
              {decision.reasons.slice(0, 3).map((r, idx) => (
                <li key={idx} className="leading-snug">
                  — {r}
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-slate-200/70 pt-3 dark:border-slate-800/80">
            <p className="font-semibold text-slate-500 dark:text-slate-400">Practical adjustments</p>
            <ul className="mt-1 space-y-1 text-slate-700 dark:text-slate-300">
              {decision.adjustments.slice(0, 3).map((adj, idx) => (
                <li key={idx} className="leading-snug">
                  — {adj}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <p className="mt-4 border-t border-slate-200/70 pt-3 text-[11px] leading-relaxed text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
        {decision.confidenceNote}
      </p>
    </section>
  );
};
