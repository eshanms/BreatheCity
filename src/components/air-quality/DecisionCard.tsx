import React from 'react';
import { ArrowRight, CheckCircle2, AlertTriangle, PauseCircle, ShieldAlert } from 'lucide-react';
import type { TrendSummary } from '../../types/airQuality';
import type { ActivityType, DecisionOutcome, DecisionResult, SensitivityGroup } from '../../types/decision';
import { ACTIVITY_LABELS, SENSITIVITY_LABELS } from '../../services/decision/decisionEngine';
import type { AppSection } from '../layout/AppShell';
import { InfoTrigger } from '../ui/InfoTrigger';

interface DecisionCardProps {
  decision: DecisionResult;
  activity: ActivityType;
  sensitivity: SensitivityGroup;
  onChangeActivity: (act: ActivityType) => void;
  onChangeSensitivity: (sens: SensitivityGroup) => void;
  trend?: TrendSummary;
  onOpenLearnTopic?: (slug?: string) => void;
  onNavigate?: (section: AppSection) => void;
}

const OUTCOME_STYLES: Record<
  DecisionOutcome,
  {
    badge: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    dotHex: string;
    chipClass: string;
  }
> = {
  GO: {
    badge: 'GO',
    label: 'Lower risk',
    icon: CheckCircle2,
    dotHex: '#059669',
    chipClass:
      'border-emerald-200 bg-emerald-50/90 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200',
  },
  CAUTION: {
    badge: 'CAUTION',
    label: 'Monitor exposure',
    icon: AlertTriangle,
    dotHex: '#D97706',
    chipClass:
      'border-amber-200 bg-amber-50/90 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200',
  },
  MODIFY: {
    badge: 'MODIFY',
    label: 'Reduce intensity',
    icon: ShieldAlert,
    dotHex: '#EA580C',
    chipClass:
      'border-orange-200 bg-orange-50/90 text-orange-800 dark:border-orange-800/60 dark:bg-orange-950/40 dark:text-orange-200',
  },
  POSTPONE: {
    badge: 'POSTPONE',
    label: 'Move indoors',
    icon: PauseCircle,
    dotHex: '#E11D48',
    chipClass:
      'border-rose-200 bg-rose-50/90 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200',
  },
};

export const DecisionCard: React.FC<DecisionCardProps> = ({
  decision,
  activity,
  sensitivity,
  onChangeActivity,
  onChangeSensitivity,
  trend,
  onOpenLearnTopic,
  onNavigate,
}) => {
  const style = OUTCOME_STYLES[decision.outcome];

  return (
    <section
      aria-labelledby="decision-heading"
      className="bc-card-hover flex h-full flex-col justify-between rounded-3xl border border-[#DCEBFF] bg-white p-6 shadow-[0_10px_30px_rgba(17,22,63,0.045)] dark:border-[#24326B] dark:bg-[#11163F]/95 sm:p-7"
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <p className="text-[11px] font-semibold tracking-[0.1em] text-[#B45309] uppercase dark:text-amber-300">
              Health Decision · Decision Engine Output
            </p>
            <InfoTrigger
              topicId="decision-outcomes"
              label="How decision verdicts are calculated"
              onOpenLearnTopic={onOpenLearnTopic}
            />
          </div>
        </div>

        <h2
          id="decision-heading"
          key={style.badge}
          className="bc-value-pop mt-1.5 font-display text-3xl font-extrabold tracking-tight text-[#11163F] dark:text-white"
        >
          {style.badge}
        </h2>

        <p className="mt-1.5 text-sm leading-relaxed text-[#68748A] dark:text-[#C9DFFF]/85">
          {decision.headline} {decision.recommendation}
        </p>

        {/* Verdict Tag Pill */}
        <div className="mt-3.5">
          <span
            key={`${decision.outcome}-${activity}`}
            className={`bc-badge-enter inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${style.chipClass}`}
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: style.dotHex }}
              aria-hidden="true"
            />
            <span>
              Engine output · {ACTIVITY_LABELS[activity]} · {style.label}
            </span>
          </span>
        </div>

        {/* Activity & Sensitivity Controls */}
        <div className="mt-4 space-y-2.5 border-t border-[#EAF3FF] pt-4 dark:border-[#24326B]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#11163F] dark:text-white">
              Activity &amp; Sensitivity
            </span>
            <label className="block">
              <span className="sr-only">Sensitivity group</span>
              <select
                value={sensitivity}
                onChange={(e) => onChangeSensitivity(e.target.value as SensitivityGroup)}
                aria-label="Sensitivity group"
                className="min-h-[40px] rounded-full border border-[#DCEBFF] bg-[#EAF3FF]/70 px-3 text-xs font-medium text-[#11163F] focus:border-[#11163F] focus:outline-none dark:border-[#24326B] dark:bg-[#192359] dark:text-white"
              >
                {(Object.keys(SENSITIVITY_LABELS) as SensitivityGroup[]).map((key) => (
                  <option key={key} value={key}>
                    {SENSITIVITY_LABELS[key]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label="Select planned activity">
            {(Object.keys(ACTIVITY_LABELS) as ActivityType[]).map((key) => {
              const active = activity === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onChangeActivity(key)}
                  aria-pressed={active}
                  className={`bc-tab relative min-h-[36px] rounded-full border px-3 py-1.5 text-xs font-medium whitespace-nowrap before:absolute before:-inset-y-1 before:inset-x-0 before:content-[''] focus-visible:outline-2 focus-visible:outline-[#11163F] ${
                    active
                      ? 'border-[#11163F] bg-[#11163F] text-white dark:border-[#EAF3FF] dark:bg-[#EAF3FF] dark:text-[#11163F]'
                      : 'border-[#DCEBFF] bg-[#EAF3FF]/45 text-[#68748A] hover:border-[#93C5FD] hover:text-[#11163F] dark:border-[#24326B] dark:bg-[#192359]/45 dark:text-[#C9DFFF]/80 dark:hover:text-white'
                  }`}
                >
                  {ACTIVITY_LABELS[key]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Driving Reason Summary */}
        <div className="mt-4 border-t border-[#EAF3FF] pt-3.5 dark:border-[#24326B]">
          <p className="text-xs font-bold text-[#11163F] dark:text-white">
            Engine explanation
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#68748A] dark:text-[#C9DFFF]/80">
            {decision.reasons[0] ?? decision.confidenceNote}
            {trend?.bestUpcomingTime && trend.bestUpcomingAqi !== null
              ? ` Cleaner window forecast around ${trend.bestUpcomingTime} (US AQI ${trend.bestUpcomingAqi}).`
              : ''}
          </p>
        </div>
      </div>

      {/* Action Buttons matching reference */}
      <div className="mt-5 flex flex-wrap items-center gap-2.5 pt-1">
        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('planner')}
            className="bc-btn-primary inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#11163F] px-5 py-2 text-xs font-semibold text-white dark:bg-[#EAF3FF] dark:text-[#11163F]"
          >
            <span>Plan my day</span>
          </button>
        )}
        <InfoTrigger
          topicId="decision-outcomes"
          label="Why this?"
          compact={false}
          onOpenLearnTopic={onOpenLearnTopic}
        />
        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('advisor')}
            className="bc-nav-link relative group inline-flex min-h-[38px] items-center gap-1 rounded-full px-3 text-xs font-semibold text-[#68748A] before:absolute before:-inset-y-1 before:inset-x-0 before:content-[''] hover:text-[#11163F] focus-visible:outline-2 focus-visible:outline-[#11163F] dark:text-[#C9DFFF]/80 dark:hover:text-white"
          >
            <span>Ask AI</span>
            <ArrowRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5" />
          </button>
        )}
      </div>
    </section>
  );
};
