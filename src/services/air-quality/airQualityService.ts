import type { LocationInfo, NormalizedAirQualityData } from '../../types/airQuality';
import { fetchOpenMeteoAirQuality, clearAirQualityCache } from './openMeteoProvider';

export interface AirQualityProviderAdapter {
  id: string;
  label: string;
  supportsMeasuredStations: boolean;
  fetchForLocation: (
    location: LocationInfo,
    options?: { bypassCache?: boolean }
  ) => Promise<NormalizedAirQualityData>;
}

const openMeteoAdapter: AirQualityProviderAdapter = {
  id: 'open-meteo-cams',
  label: 'Open-Meteo / Copernicus CAMS',
  supportsMeasuredStations: false,
  fetchForLocation: fetchOpenMeteoAirQuality,
};

/**
 * Primary air quality data service abstraction.
 * Allows plugging in CPCB or OpenAQ measured station providers in the future
 * without rewriting UI components.
 */
export const airQualityService = {
  getActiveProvider(): AirQualityProviderAdapter {
    return openMeteoAdapter;
  },

  async getAirQuality(
    location: LocationInfo,
    options: { bypassCache?: boolean } = {}
  ): Promise<NormalizedAirQualityData> {
    return openMeteoAdapter.fetchForLocation(location, options);
  },

  async getBatchAirQuality(locations: LocationInfo[]): Promise<Array<{ location: LocationInfo; data: NormalizedAirQualityData | null; error?: string }>> {
    const results = await Promise.allSettled(
      locations.map((loc) => openMeteoAdapter.fetchForLocation(loc))
    );

    return results.map((res, idx) => {
      if (res.status === 'fulfilled') {
        return { location: locations[idx], data: res.value };
      }
      return {
        location: locations[idx],
        data: null,
        error: res.reason instanceof Error ? res.reason.message : 'Unavailable',
      };
    });
  },

  clearCache: clearAirQualityCache,
};
