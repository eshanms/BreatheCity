import React from 'react';
import { Sun } from 'lucide-react';
import type { WeatherConditions } from '../../types/airQuality';

interface WeatherStripProps {
  weather: WeatherConditions;
}

export const WeatherStrip: React.FC<WeatherStripProps> = ({ weather }) => {
  const windDispersionHint =
    weather.windSpeedKmh === null
      ? 'dispersion context unavailable'
      : weather.windSpeedKmh >= 15
        ? 'good atmospheric mixing'
        : weather.windSpeedKmh >= 8
          ? 'light mixing breeze'
          : 'calm stagnant air';

  return (
    <section
      aria-label="Weather context"
      className="bc-card-hover group rounded-3xl border border-[#DCEBFF] bg-white p-6 shadow-[0_10px_30px_rgba(17,22,63,0.045)] dark:border-[#24326B] dark:bg-[#11163F]/95"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-extrabold text-[#11163F] dark:text-white">
            Weather context
          </h2>
          <p className="text-xs text-[#68748A] dark:text-[#C9DFFF]/75">
            Conditions influencing exposure
          </p>
        </div>
        <Sun className="h-5 w-5 shrink-0 text-[#68748A] transition-transform duration-300 group-hover:rotate-12 group-hover:text-[#2563EB] dark:text-[#93C5FD]" aria-hidden="true" />
      </div>

      <div className="mt-4 flex items-baseline gap-2">
        <span
          className="font-display text-4xl font-extrabold tracking-tight text-[#11163F] dark:text-white"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {weather.temperatureC !== null ? `${Math.round(weather.temperatureC)}°` : '—'}
        </span>
        <span className="text-sm text-[#68748A] dark:text-[#C9DFFF]/80">
          C · {windDispersionHint}
        </span>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3 border-t border-[#EAF3FF] pt-4 dark:border-[#24326B]">
        <div>
          <p className="text-xs font-semibold text-[#11163F] dark:text-white">Humidity</p>
          <p className="mt-0.5 font-mono text-xs text-[#68748A] dark:text-[#C9DFFF]/80">
            {weather.humidityPercent !== null ? `${Math.round(weather.humidityPercent)}%` : '—'}
          </p>
        </div>

        <div>
          <p className="text-xs font-semibold text-[#11163F] dark:text-white">Wind</p>
          <p className="mt-0.5 font-mono text-xs text-[#68748A] dark:text-[#C9DFFF]/80">
            {weather.windSpeedKmh !== null ? `${weather.windSpeedKmh.toFixed(0)} km/h` : '—'}
          </p>
        </div>

        <div>
          <p className="text-xs font-semibold text-[#11163F] dark:text-white">Direction</p>
          <p className="mt-0.5 font-mono text-xs text-[#68748A] dark:text-[#C9DFFF]/80">
            {weather.windCompass ?? '—'}
          </p>
        </div>
      </div>
    </section>
  );
};
