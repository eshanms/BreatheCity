import type { ActivityIntensity, ActivityType, DecisionResult, SensitivityGroup } from './decision';

export type PlannerDayOffset = 0 | 1 | 2; // 0 = Today, 1 = Tomorrow, 2 = Day +2

export interface PlannedActivity {
  id: string;
  title: string;
  activityType: ActivityType;
  intensity: ActivityIntensity;
  dayOffset: PlannerDayOffset;
  startHour: number; // 0..23
  durationMinutes: number;
}

export interface BetterWindowSuggestion {
  dayOffset: PlannerDayOffset;
  startHour: number;
  timeLabel: string;
  projectedAqi: number | null;
  projectedPm25: number | null;
  outcome: DecisionResult['outcome'];
}

export type PlannerUnavailableReason = 'no_feed' | 'passed_today' | 'no_future_today' | 'no_day_data';

export interface ActivityEvaluation {
  activity: PlannedActivity;
  sensitivity: SensitivityGroup;
  matchedHoursCount: number;
  projectedAvgAqi: number | null;
  projectedPeakAqi: number | null;
  projectedAvgPm25: number | null;
  decision: DecisionResult;
  betterWindow: BetterWindowSuggestion | null;
  forecastAvailable: boolean;
  unavailableReason?: PlannerUnavailableReason;
}
