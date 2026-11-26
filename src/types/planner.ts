import type { ActivityIntensity, ActivityType, DecisionResult, SensitivityGroup } from './decision';

export interface PlannedActivity {
  id: string;
  title: string;
  activityType: ActivityType;
  intensity: ActivityIntensity;
  dayOffset: 0 | 1; // 0 = Today, 1 = Tomorrow
  startHour: number; // 0..23
  durationMinutes: number;
}

export interface BetterWindowSuggestion {
  dayOffset: 0 | 1;
  startHour: number;
  timeLabel: string;
  projectedAqi: number | null;
  projectedPm25: number | null;
  outcome: DecisionResult['outcome'];
}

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
}
