import type {
  AdvisorStructuredResponse,
  EnvironmentalContext,
} from '../../types/advisor';
import type { DecisionResult } from '../../types/decision';
import {
  assessSymptomSafety,
  buildEmergencyGuardrailResponse,
  buildNonUrgentSymptomGuardrailResponse,
} from './safetyGuardrail';

/**
 * Builds a deterministic fallback or safety-guardrail advisor response when Gemini AI is
 * unavailable or bypassed for symptom safety precedence.
 */
export function buildDegradedFallback(
  context: EnvironmentalContext,
  decision: DecisionResult,
  question?: string
): AdvisorStructuredResponse {
  if (question) {
    const safety = assessSymptomSafety(question);
    if (safety.severity === 'urgent_emergency') {
      return buildEmergencyGuardrailResponse(context);
    }
    if (safety.severity === 'non_urgent_symptom') {
      return buildNonUrgentSymptomGuardrailResponse(context, decision);
    }
  }

  const aqiText =
    context.airQuality.aqiValue !== null
      ? `${context.airQuality.standardName} ${context.airQuality.aqiValue} (${context.airQuality.categoryLabel})`
      : 'unavailable';

  return {
    recommendation: `${decision.outcome}: ${decision.recommendation}`,
    why: `Current baseline in ${context.location.name} is ${aqiText}${
      context.airQuality.dominantPollutantLabel
        ? ` driven primarily by ${context.airQuality.dominantPollutantLabel}`
        : ''
    }. ${decision.reasons.join(' ')}`,
    whatYouCanDo: decision.adjustments,
    betterTiming:
      context.forecast.bestWindowTime && context.forecast.bestWindowAqi !== null
        ? `Cleanest upcoming modeled window is ${context.forecast.bestWindowTime} (US AQI ${context.forecast.bestWindowAqi}).`
        : context.forecast.summaryText,
    cautionFactors: [
      context.weather.windSpeedKmh !== null
        ? `Wind speed: ${context.weather.windSpeedKmh.toFixed(1)} km/h`
        : 'Wind speed unavailable',
      `Data origin: ${context.airQuality.dataType} (${context.airQuality.providerName})`,
    ],
    groundingNote: `Deterministic rule-based guidance grounded in ${context.airQuality.dataType} telemetry from ${context.airQuality.providerName}.`,
    followUpQuestions: [
      'Can I go running right now?',
      'Is tomorrow better for outdoor activities?',
    ],
    isAiGenerated: false,
    sourceType: 'deterministic-fallback',
  };
}
