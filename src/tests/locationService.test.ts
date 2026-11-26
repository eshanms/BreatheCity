import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectCurrentLocation,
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
  }
  assert.equal(isIndianBoundingBox(51.5072, -0.1276), false);
});
