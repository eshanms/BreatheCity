import type { AqiStandard, DataOriginType, FreshnessStatus, PollutantId } from './airQuality';

export type ActivityType =
  | 'commute'
  | 'walking'
  | 'running'
  | 'cycling'
  | 'outdoor_sports'
  | 'school_college'
  | 'outdoor_work';

export type ActivityIntensity = 'low' | 'moderate' | 'vigorous';

export type SensitivityGroup = 'general' | 'sensitive' | 'children_elderly';

export type DecisionOutcome = 'GO' | 'CAUTION' | 'MODIFY' | 'POSTPONE';

export interface DecisionInput {
  aqiValue: number | null;
  aqiStandard: AqiStandard;
  pm25: number | null;
  pm10: number | null;
  no2: number | null;
  o3: number | null;
  /** Ambient sulphur dioxide in µg/m³ (optional for backward compatibility). */
  so2?: number | null;
  /** Ambient carbon monoxide in mg/m³ (optional for backward compatibility). */
  co?: number | null;
  dominantPollutant: PollutantId | null;
  freshness: FreshnessStatus;
  dataType: DataOriginType;
  activity: ActivityType;
  intensity: ActivityIntensity;
  durationMinutes: number;
  sensitivity: SensitivityGroup;
  windSpeedKmh: number | null;
  trendDirection: 'improving' | 'worsening' | 'steady' | 'insufficient';
  /** Distinguishes current ambient evaluation from hourly or multi-hour forecast evaluation. */
  evaluationContext?: 'current' | 'hourly_forecast' | 'window_forecast';
}

export interface DecisionResult {
  outcome: DecisionOutcome;
  headline: string;
  recommendation: string;
  reasons: string[];
  adjustments: string[];
  confidenceNote: string;
  effectiveScore: number | null;
}
