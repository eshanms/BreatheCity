import test from 'node:test';
import assert from 'node:assert/strict';
import type { LocationInfo, NormalizedAirQualityData } from '../types/airQuality.ts';
import {
  EXPLORE_GLOBE_LEGEND,
  buildCityComparisonSummary,
  canCompareCity,
  getExploreGlobeMarkerMeta,
  toggleCompareSelection,
  upsertCityReading,
  type CityReading,
} from '../features/explore/exploreHelpers.ts';
import { getUsAqiCategory } from '../services/air-quality/aqiCalculator.ts';

function makeLocation(id: string, name: string, isIndia = false): LocationInfo {
  return {
    id,
    name,
    country: isIndia ? 'India' : 'Testland',
    countryCode: isIndia ? 'IN' : 'TL',
    latitude: 10,
    longitude: 20,
    timezone: 'UTC',
    isIndia,
    source: 'search',
  };
}

const dummyData = {} as NormalizedAirQualityData;

function makeNormalizedForExplore(params: {
  location: LocationInfo;
  primaryStandard: 'IN_NAQI' | 'US_AQI' | 'EU_EAQI';
  primaryValue: number;
  usAqiValue: number | null;
  pm25: number;
}): NormalizedAirQualityData {
  const usCategory = params.usAqiValue !== null ? getUsAqiCategory(params.usAqiValue) : null;
  return {
    location: params.location,
    provenance: {
      providerName: 'Open-Meteo',
      dataType: 'modeled',
      stationName: null,
      timestampIso: '2026-11-26T06:00:00.000Z',
      fetchedAtIso: '2026-11-26T06:00:00.000Z',
      ageMinutes: 5,
      freshness: 'fresh',
      explanation: 'Test',
    },
    primaryAqi: {
      standard: params.primaryStandard,
      standardName: params.primaryStandard,
      value: params.primaryValue,
      category: null,
      dataType: 'modeled',
      isOfficialStationCalculation: false,
      note: 'Test',
    },
    availableIndices: {
      IN_NAQI: {
        standard: 'IN_NAQI',
        standardName: 'Indian NAQI',
        value: params.primaryStandard === 'IN_NAQI' ? params.primaryValue : null,
        category: null,
        dataType: 'modeled',
        isOfficialStationCalculation: false,
        note: 'Test',
      },
      US_AQI: {
        standard: 'US_AQI',
        standardName: 'US EPA AQI',
        value: params.usAqiValue,
        category: usCategory,
        dataType: 'modeled',
        isOfficialStationCalculation: false,
        note: 'Test',
      },
      EU_EAQI: {
        standard: 'EU_EAQI',
        standardName: 'European AQI',
        value: params.primaryStandard === 'EU_EAQI' ? params.primaryValue : null,
        category: null,
        dataType: 'modeled',
        isOfficialStationCalculation: false,
        note: 'Test',
      },
    },
    dominantPollutant: 'pm2_5',
    dominantPollutantLabel: 'PM2.5',
    pollutants: {
      pm2_5: {
        id: 'pm2_5',
        label: 'Fine Particulate Matter',
        formula: 'PM2.5',
        value: params.pm25,
        unit: 'µg/m³',
        averagingPeriod: 'Modeled 1-hour',
        subIndexNAQI: null,
        statusNote: 'Test',
      },
      pm10: {
        id: 'pm10',
        label: 'Coarse Particulate Matter',
        formula: 'PM10',
        value: 40,
        unit: 'µg/m³',
        averagingPeriod: 'Modeled 1-hour',
        subIndexNAQI: null,
        statusNote: 'Test',
      },
      no2: {
        id: 'no2',
        label: 'Nitrogen Dioxide',
        formula: 'NO2',
        value: 20,
        unit: 'µg/m³',
        averagingPeriod: 'Modeled 1-hour',
        subIndexNAQI: null,
        statusNote: 'Test',
      },
      o3: {
        id: 'o3',
        label: 'Ground-Level Ozone',
        formula: 'O3',
        value: 40,
        unit: 'µg/m³',
        averagingPeriod: 'Modeled 1-hour',
        subIndexNAQI: null,
        statusNote: 'Test',
      },
      co: {
        id: 'co',
        label: 'Carbon Monoxide',
        formula: 'CO',
        value: 0.5,
        unit: 'mg/m³',
        averagingPeriod: 'Modeled 1-hour',
        subIndexNAQI: null,
        statusNote: 'Test',
      },
      so2: {
        id: 'so2',
        label: 'Sulphur Dioxide',
        formula: 'SO2',
        value: 10,
        unit: 'µg/m³',
        averagingPeriod: 'Modeled 1-hour',
        subIndexNAQI: null,
        statusNote: 'Test',
      },
      nh3: {
        id: 'nh3',
        label: 'Ammonia',
        formula: 'NH3',
        value: null,
        unit: 'µg/m³',
        averagingPeriod: 'Station-only',
        subIndexNAQI: null,
        statusNote: 'Unavailable',
      },
    },
    weather: {
      temperatureC: 25,
      humidityPercent: 50,
      windSpeedKmh: 10,
      windDirectionDeg: 90,
      windCompass: 'E',
      timestamp: null,
    },
    hourly: [],
    trend: {
      direction: 'steady',
      deltaNext6h: 0,
      peakUpcomingAqi: null,
      peakUpcomingTime: null,
      bestUpcomingAqi: null,
      bestUpcomingTime: null,
      summaryText: 'Steady',
    },
    pm25Rolling24hAvg: null,
    pm10Rolling24hAvg: null,
  };
}

test('upsertCityReading deduplicates cities by location.id across repeated inspections', () => {
  const delhi = makeLocation('in-delhi', 'Delhi');
  const paris = makeLocation('global-paris', 'Paris');

  let list: CityReading[] = [{ location: delhi, data: dummyData }];
  list = upsertCityReading(list, { location: paris, data: dummyData });
  list = upsertCityReading(list, { location: paris, data: dummyData });
  list = upsertCityReading(list, { location: delhi, data: dummyData });

  assert.equal(list.length, 2);
  assert.equal(list.filter((r) => r.location.id === 'global-paris').length, 1);
});

test('toggleCompareSelection prevents adding failed-load cities while keeping valid comparisons working', () => {
  const delhi = makeLocation('in-delhi', 'Delhi');
  const bengaluru = makeLocation('in-bengaluru', 'Bengaluru');
  const broken = makeLocation('geo-broken', 'Broken City');

  const readings: CityReading[] = [
    { location: delhi, data: dummyData },
    { location: bengaluru, data: dummyData },
    { location: broken, data: null, error: 'Upstream timeout' },
  ];

  assert.equal(canCompareCity(readings, 'geo-broken'), false);
  assert.equal(canCompareCity(readings, 'in-delhi'), true);

  const afterBroken = toggleCompareSelection(['in-delhi'], 'geo-broken', readings);
  assert.deepEqual(afterBroken, ['in-delhi']);

  const afterValid = toggleCompareSelection(['in-delhi'], 'in-bengaluru', readings);
  assert.deepEqual(afterValid, ['in-delhi', 'in-bengaluru']);
});

test('EXPLORE_GLOBE_LEGEND covers all 6 US AQI tiers with distinct colors matching globe markers', () => {
  assert.equal(EXPLORE_GLOBE_LEGEND.length, 6);
  const colors = EXPLORE_GLOBE_LEGEND.map((item) => item.color);
  assert.equal(new Set(colors).size, 6);

  const sampleValues = [25, 75, 125, 175, 250, 350];
  sampleValues.forEach((val, idx) => {
    const loc = makeLocation(`city-${val}`, `City ${val}`);
    const marker = getExploreGlobeMarkerMeta(
      makeNormalizedForExplore({
        location: loc,
        primaryStandard: 'IN_NAQI',
        primaryValue: 400, // deliberately distinct from US AQI to ensure marker uses US_AQI
        usAqiValue: val,
        pm25: 20,
      })
    );
    assert.equal(marker.value, val);
    assert.equal(marker.accentHex, EXPLORE_GLOBE_LEGEND[idx].color);
    assert.match(marker.tooltipText, /^US AQI /);
  });
});

test('buildCityComparisonSummary uses consistent US_AQI across Indian and global cities and flags distinct standards if US_AQI is missing', () => {
  const delhiLoc = makeLocation('in-delhi', 'Delhi', true);
  const parisLoc = makeLocation('global-paris', 'Paris', false);

  const delhiReading: CityReading = {
    location: delhiLoc,
    data: makeNormalizedForExplore({
      location: delhiLoc,
      primaryStandard: 'IN_NAQI',
      primaryValue: 310,
      usAqiValue: 185,
      pm25: 105,
    }),
  };
  const parisReading: CityReading = {
    location: parisLoc,
    data: makeNormalizedForExplore({
      location: parisLoc,
      primaryStandard: 'US_AQI',
      primaryValue: 45,
      usAqiValue: 45,
      pm25: 10,
    }),
  };

  const summary = buildCityComparisonSummary(delhiReading, parisReading);
  assert.ok(summary !== null);
  assert.match(summary!, /Paris is 140 US AQI points cleaner than Delhi/);

  // If US AQI is unavailable on Delhi, summary must explicitly disclose distinct AQI standards
  const delhiNoUs: CityReading = {
    location: delhiLoc,
    data: makeNormalizedForExplore({
      location: delhiLoc,
      primaryStandard: 'IN_NAQI',
      primaryValue: 310,
      usAqiValue: null,
      pm25: 105,
    }),
  };
  const distinctSummary = buildCityComparisonSummary(delhiNoUs, parisReading);
  assert.ok(distinctSummary !== null);
  assert.match(distinctSummary!, /IN NAQI 310.*US AQI 45.*distinct AQI standards/);
});
