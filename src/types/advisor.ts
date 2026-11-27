import type { AqiStandard, DataOriginType, FreshnessStatus, PollutantId } from './airQuality';
import type { ActivityType, DecisionOutcome, SensitivityGroup } from './decision';

export interface EnvironmentalContext {
  location: {
    name: string;
    region?: string;
    country: string;
    isIndia: boolean;
    timezone: string;
  };
  airQuality: {
    standard: AqiStandard;
    standardName: string;
    aqiValue: number | null;
    categoryLabel: string;
    dominantPollutant: PollutantId | null;
    dominantPollutantLabel: string | null;
    dataType: DataOriginType;
    providerName: string;
    timestampIso: string | null;
    freshness: FreshnessStatus;
  };
  pollutants: {
    pm2_5_ugm3: number | null;
    pm10_ugm3: number | null;
    no2_ugm3: number | null;
    o3_ugm3: number | null;
    co_mgm3: number | null;
    so2_ugm3: number | null;
    nh3_ugm3: number | null;
  };
  weather: {
    temperatureC: number | null;
    humidityPercent: number | null;
    windSpeedKmh: number | null;
    windCompass: string | null;
  };
  forecast: {
    trendDirection: 'improving' | 'worsening' | 'steady' | 'insufficient';
    deltaNext6h: number | null;
    bestWindowTime: string | null;
    bestWindowAqi: number | null;
    peakWindowTime: string | null;
    peakWindowAqi: number | null;
    summaryText: string;
  };
  decision: {
    activity: ActivityType;
    sensitivity: SensitivityGroup;
    outcome: DecisionOutcome;
    headline: string;
    reasons: string[];
    adjustments: string[];
  };
}

export type AdvisorSourceType =
  | 'gemini-ai'
  | 'deterministic-fallback'
  | 'deterministic-guardrail';

export type SymptomSafetyLevel = 'none' | 'non_urgent_symptom' | 'urgent_emergency';

export interface AdvisorStructuredResponse {
  recommendation: string;
  why: string;
  whatYouCanDo: string[];
  betterTiming: string;
  cautionFactors: string[];
  groundingNote: string;
  followUpQuestions: string[];
  modelUsed?: string;
  isAiGenerated?: boolean;
  sourceType?: AdvisorSourceType;
  safetyLevel?: SymptomSafetyLevel;
}

export interface AdvisorHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface AdvisorMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  structured?: AdvisorStructuredResponse;
  sourceType?: AdvisorSourceType;
  timestampIso: string;
  isError?: boolean;
  failedQuestion?: string;
}
