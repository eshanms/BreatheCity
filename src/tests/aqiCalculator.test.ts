import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateIndianNAQI,
  computeCpcbSubIndex,
  getEuEaqiCategory,
  getIndianNaqiCategory,
  getUsAqiCategory,
} from '../services/air-quality/aqiCalculator.ts';

test('Indian NAQI category boundaries match CPCB 6-tier scale', () => {
  assert.equal(getIndianNaqiCategory(0)?.label, 'Good');
  assert.equal(getIndianNaqiCategory(50)?.label, 'Good');
  assert.equal(getIndianNaqiCategory(51)?.label, 'Satisfactory');
  assert.equal(getIndianNaqiCategory(100)?.label, 'Satisfactory');
  assert.equal(getIndianNaqiCategory(101)?.label, 'Moderate');
  assert.equal(getIndianNaqiCategory(200)?.label, 'Moderate');
  assert.equal(getIndianNaqiCategory(201)?.label, 'Poor');
  assert.equal(getIndianNaqiCategory(300)?.label, 'Poor');
  assert.equal(getIndianNaqiCategory(301)?.label, 'Very Poor');
  assert.equal(getIndianNaqiCategory(400)?.label, 'Very Poor');
  assert.equal(getIndianNaqiCategory(401)?.label, 'Severe');
  assert.equal(getIndianNaqiCategory(500)?.label, 'Severe');
  assert.equal(getIndianNaqiCategory(null), null);
});

test('US AQI and European AQI categories remain distinct from Indian NAQI', () => {
  assert.equal(getUsAqiCategory(75)?.label, 'Moderate'); // 51-100 in US AQI is Moderate, whereas in Indian NAQI it is Satisfactory
  assert.equal(getIndianNaqiCategory(75)?.label, 'Satisfactory');
  assert.equal(getUsAqiCategory(125)?.label, 'Unhealthy for Sensitive Groups');
  assert.equal(getEuEaqiCategory(15)?.label, 'Good');
  assert.equal(getEuEaqiCategory(35)?.label, 'Fair');
  assert.equal(getEuEaqiCategory(70)?.label, 'Poor');
});

test('CPCB sub-index interpolation computes accurate PM2.5 sub-indices', () => {
  assert.equal(computeCpcbSubIndex('pm2_5', 30), 50);
  assert.equal(computeCpcbSubIndex('pm2_5', 60), 100);
  assert.equal(computeCpcbSubIndex('pm2_5', 90), 200);
  assert.equal(computeCpcbSubIndex('pm2_5', null), null);
});

test('calculateIndianNAQI rejects insufficient averaging periods or missing particulates', () => {
  const invalidPeriod = calculateIndianNAQI({
    hasValidAveragingPeriods: false,
    isMeasuredStationData: false,
    averages: { pm2_5: 80, pm10: 140, no2: 50 },
  });
  assert.equal(invalidPeriod.aqi, null);
  assert.equal(invalidPeriod.isValidOfficialInput, false);

  const missingParticulate = calculateIndianNAQI({
    hasValidAveragingPeriods: true,
    isMeasuredStationData: true,
    averages: { no2: 50, so2: 20, co: 1.2 },
  });
  assert.equal(missingParticulate.aqi, null);

  const valid = calculateIndianNAQI({
    hasValidAveragingPeriods: true,
    isMeasuredStationData: true,
    averages: { pm2_5: 90, pm10: 100, no2: 40 },
  });
  assert.equal(valid.aqi, 200);
  assert.equal(valid.dominantPollutant, 'pm2_5');
  assert.equal(valid.isValidOfficialInput, true);
});
