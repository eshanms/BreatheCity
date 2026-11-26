import React from 'react';
import { Droplets, Thermometer, Wind } from 'lucide-react';
import type { WeatherConditions } from '../../types/airQuality';

interface WeatherStripProps {
  weather: WeatherConditions;
}

function getDispersionSummary(windSpeedKmh: number | null): {
  status: string;
  detail: string;
  toneClass: string;
} {
  if (windSpeedKmh === null) {
    return {
      status: 'Unavailable',
      detail: 'Wind dispersion estimate is unavailable for this reading.',
      toneClass: 'text-slate-500 dark:text-slate-400',
    };
  }
  if (windSpeedKmh < 6) {
    return {
      status: 'Low Dispersion (Stagnant)',
      detail: 'Calm surface air slows mixing — particulates tend to linger near street level.',
      toneClass: 'text-amber-700 dark:text-amber-300',
    };
  }
  if (windSpeedKmh < 14) {
    return {
      status: 'Moderate Dispersion',
      detail: 'Light breeze provides steady, partial mixing of urban emissions.',
      toneClass: 'text-slate-700 dark:text-slate-200',
    };
  }
  return {
    status: 'Active Dispersion',
    detail: 'Sustained airflow helps clear suspended particulates and traffic exhaust.',
    toneClass: 'text-teal-700 dark:text-teal-300',
  };
}

export const WeatherStrip: React.FC<WeatherStripProps> = ({ weather }) => {
  const dispersion = getDispersionSummary(weather.windSpeedKmh);
  const compassDeg = weather.windDirectionDeg ?? 0;

  return (
    <section
      aria-label="Atmospheric dispersion and weather conditions"
      className="border-y border-slate-900/10 py-5 dark:border-white/10"
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-center">
        {/* 4 Clean Open Telemetry Metrics */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:col-span-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/80 text-slate-700 shadow-2xs ring-1 ring-slate-200/80 dark:bg-slate-900/80 dark:text-slate-300 dark:ring-slate-800">
              <Thermometer className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-slate-400">Temperature</p>
              <p className="font-mono text-lg font-semibold text-slate-900 dark:text-slate-100">
                {weather.temperatureC !== null ? `${weather.temperatureC.toFixed(1)}` : 'Unavailable'}
                {weather.temperatureC !== null && (
                  <span className="ml-0.5 text-xs font-normal text-slate-500 dark:text-slate-400">
                    °C
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/80 text-slate-700 shadow-2xs ring-1 ring-slate-200/80 dark:bg-slate-900/80 dark:text-slate-300 dark:ring-slate-800">
              <Droplets className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-slate-400">Humidity</p>
              <p className="font-mono text-lg font-semibold text-slate-900 dark:text-slate-100">
                {weather.humidityPercent !== null
                  ? `${Math.round(weather.humidityPercent)}`
                  : 'Unavailable'}
                {weather.humidityPercent !== null && (
                  <span className="ml-0.5 text-xs font-normal text-slate-500 dark:text-slate-400">
                    %
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/80 text-slate-700 shadow-2xs ring-1 ring-slate-200/80 dark:bg-slate-900/80 dark:text-slate-300 dark:ring-slate-800">
              <Wind className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-slate-400">Wind Speed</p>
              <p className="font-mono text-lg font-semibold text-slate-900 dark:text-slate-100">
                {weather.windSpeedKmh !== null ? `${weather.windSpeedKmh.toFixed(1)}` : 'Unavailable'}
                {weather.windSpeedKmh !== null && (
                  <span className="ml-0.5 text-xs font-normal text-slate-500 dark:text-slate-400">
                    km/h
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/80 text-teal-700 shadow-2xs ring-1 ring-slate-200/80 dark:bg-slate-900/80 dark:text-teal-300 dark:ring-slate-800"
              aria-hidden="true"
            >
              <svg viewBox="0 0 28 28" className="h-6 w-6">
                <circle
                  cx="14"
                  cy="14"
                  r="11"
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity="0.25"
                  strokeWidth="1.25"
                />
                <g
                  style={{
                    transform: `rotate(${compassDeg}deg)`,
                    transformOrigin: '14px 14px',
                    transition: 'transform 400ms cubic-bezier(0.16, 1, 0.3, 1)',
                  }}
                >
                  <polygon points="14,5 17,16 14,14 11,16" fill="currentColor" />
                </g>
              </svg>
            </div>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-slate-400">Wind Vector</p>
              <p className="font-mono text-lg font-semibold text-slate-900 dark:text-slate-100">
                {weather.windCompass ?? 'Unavailable'}
                {weather.windDirectionDeg !== null && (
                  <span className="ml-1 text-xs font-normal text-slate-500 dark:text-slate-400">
                    {Math.round(weather.windDirectionDeg)}°
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Dispersion Context */}
        <div className="border-t border-slate-900/10 pt-3 lg:col-span-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0 dark:border-white/10">
          <p className={`text-xs font-semibold ${dispersion.toneClass}`}>
            {dispersion.status}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {dispersion.detail}
          </p>
        </div>
      </div>
    </section>
  );
};
