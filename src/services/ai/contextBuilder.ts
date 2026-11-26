import type { NormalizedAirQualityData } from '../../types/airQuality';
import type { EnvironmentalContext } from '../../types/advisor';
import type { ActivityType, DecisionResult, SensitivityGroup } from '../../types/decision';

/**
 * Transforms normalized environmental telemetry and deterministic decision outputs
 * into a compact, strictly grounded context payload for the Gemini AI Advisor.
 */
export function buildEnvironmentalContext(
  data: NormalizedAirQualityData,
  decision: DecisionResult,
  activity: ActivityType,
  sensitivity: SensitivityGroup
): EnvironmentalContext {
  return {
    location: {
      name: data.location.name,
      region: data.location.stateOrRegion,
      country: data.location.country,
      isIndia: data.location.isIndia,
      timezone: data.location.timezone,
    },
    airQuality: {
      standard: data.primaryAqi.standard,
      standardName: data.primaryAqi.standardName,
      aqiValue: data.primaryAqi.value,
      categoryLabel: data.primaryAqi.category?.label ?? 'Unavailable',
      dominantPollutant: data.dominantPollutant,
      dominantPollutantLabel: data.dominantPollutantLabel,
      dataType: data.provenance.dataType,
      providerName: data.provenance.providerName,
      timestampIso: data.provenance.timestampIso,
      freshness: data.provenance.freshness,
    },
    pollutants: {
      pm2_5_ugm3: data.pollutants.pm2_5.value,
      pm10_ugm3: data.pollutants.pm10.value,
      no2_ugm3: data.pollutants.no2.value,
      o3_ugm3: data.pollutants.o3.value,
      co_mgm3: data.pollutants.co.value,
      so2_ugm3: data.pollutants.so2.value,
      nh3_ugm3: data.pollutants.nh3.value,
    },
    weather: {
      temperatureC: data.weather.temperatureC,
      humidityPercent: data.weather.humidityPercent,
      windSpeedKmh: data.weather.windSpeedKmh,
      windCompass: data.weather.windCompass,
    },
    forecast: {
      trendDirection: data.trend.direction,
      deltaNext6h: data.trend.deltaNext6h,
      bestWindowTime: data.trend.bestUpcomingTime,
      bestWindowAqi: data.trend.bestUpcomingAqi,
      peakWindowTime: data.trend.peakUpcomingTime,
      peakWindowAqi: data.trend.peakUpcomingAqi,
      summaryText: data.trend.summaryText,
    },
    decision: {
      activity,
      sensitivity,
      outcome: decision.outcome,
      headline: decision.headline,
      reasons: decision.reasons,
      adjustments: decision.adjustments,
    },
  };
}
