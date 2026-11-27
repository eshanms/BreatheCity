import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectCurrentLocation,
  formatCoordinates,
  isIndianBoundingBox,
} from '../services/location/locationService.ts';

test('detectCurrentLocation handles permission denied gracefully without throwing', async () => {
  const deniedGeo = {
    getCurrentPosition: (
      _success: (pos: { coords: { latitude: number; longitude: number } }) => void,
      error: (err: { code: number; message: string }) => void
    ) => {
      error({ code: 1, message: 'User denied Geolocation' });
    },
  };

  const outcome = await detectCurrentLocation(deniedGeo);
  assert.equal(outcome.status, 'denied');
  assert.match(outcome.message, /declined/i);
});

test('detectCurrentLocation classifies Indian coordinates correctly', async () => {
  const grantedGeo = {
    getCurrentPosition: (
      success: (pos: { coords: { latitude: number; longitude: number } }) => void
    ) => {
      success({ coords: { latitude: 19.076, longitude: 72.8777 } });
    },
  };

  const outcome = await detectCurrentLocation(grantedGeo);
  assert.equal(outcome.status, 'granted');
  if (outcome.status === 'granted') {
    assert.equal(outcome.location.isIndia, true);
    assert.equal(outcome.location.countryCode, 'IN');
    assert.equal(outcome.location.stateOrRegion, '19.08°N, 72.88°E');
  }
  assert.equal(isIndianBoundingBox(51.5072, -0.1276), false);
});

test('formatCoordinates formats southern and western hemispheres accurately', async () => {
  assert.equal(formatCoordinates(-33.8688, 151.2093), '33.87°S, 151.21°E');
  assert.equal(formatCoordinates(-23.5505, -46.6333), '23.55°S, 46.63°W');
  assert.equal(formatCoordinates(40.7128, -74.006), '40.71°N, 74.01°W');

  const southWestGeo = {
    getCurrentPosition: (
      success: (pos: { coords: { latitude: number; longitude: number } }) => void
    ) => {
      success({ coords: { latitude: -33.4489, longitude: -70.6693 } });
    },
  };

  const outcome = await detectCurrentLocation(southWestGeo);
  assert.equal(outcome.status, 'granted');
  if (outcome.status === 'granted') {
    assert.equal(outcome.location.isIndia, false);
    assert.equal(outcome.location.stateOrRegion, '33.45°S, 70.67°W');
  }
});
