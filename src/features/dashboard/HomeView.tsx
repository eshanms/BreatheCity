import React from 'react';
import { ArrowRight, CalendarClock, Compass, MessageSquareText, Moon, Sun } from 'lucide-react';
import type { AqiStandard, NormalizedAirQualityData } from '../../types/airQuality';
import type { ActivityType, DecisionResult, SensitivityGroup } from '../../types/decision';
import type { ThemeMode } from '../../hooks/useTheme';
import type { AppSection } from '../../components/layout/AppShell';
import { AqiGauge } from '../../components/air-quality/AqiGauge';
import { PollutantGrid } from '../../components/air-quality/PollutantGrid';
import { WeatherStrip } from '../../components/air-quality/WeatherStrip';
import { DecisionCard } from '../../components/air-quality/DecisionCard';
import { HourlyTrendChart } from '../../components/charts/HourlyTrendChart';
import { OnboardingBanner } from '../../components/air-quality/OnboardingBanner';

interface HomeViewProps {
  data: NormalizedAirQualityData;
  selectedStandard: AqiStandard;
  onSelectStandard: (std: AqiStandard) => void;
  decision: DecisionResult;
  activity: ActivityType;
  sensitivity: SensitivityGroup;
  onChangeActivity: (act: ActivityType) => void;
  onChangeSensitivity: (sens: SensitivityGroup) => void;
  onRefresh: () => void;
  refreshing: boolean;
  onDetectGps: () => void;
  detectingGps: boolean;
  geoDeclined: boolean;
  onNavigate: (section: AppSection) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  data,
  selectedStandard,
  onSelectStandard,
  decision,
  activity,
  sensitivity,
  onChangeActivity,
  onChangeSensitivity,
  onRefresh,
  refreshing,
  onDetectGps,
  detectingGps,
  geoDeclined,
  onNavigate,
  theme,
  onToggleTheme,
}) => {
  return (
    <div className="space-y-8">
      <OnboardingBanner
        onDetectGps={onDetectGps}
        detectingGps={detectingGps}
        geoDeclined={geoDeclined}
      />

      {/* Asymmetric Open-Canvas Hero: Live Atmospheric Dial + Immediate Activity Decision */}
      <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-7">
          <AqiGauge
            data={data}
            selectedStandard={selectedStandard}
            onSelectStandard={onSelectStandard}
            onRefresh={onRefresh}
            refreshing={refreshing}
          />
        </div>

        <div className="lg:col-span-5">
          <DecisionCard
            decision={decision}
            activity={activity}
            sensitivity={sensitivity}
            onChangeActivity={onChangeActivity}
            onChangeSensitivity={onChangeSensitivity}
            trend={data.trend}
          />
        </div>
      </div>

      {/* Atmospheric Dispersion & Weather Telemetry Ribbon */}
      <WeatherStrip weather={data.weather} />

      {/* Pollutant Intelligence */}
      <PollutantGrid
        pollutants={data.pollutants}
        dominantPollutant={data.dominantPollutant}
      />

      {/* 24h Trajectory + Action Pathways */}
      <div className="space-y-5">
        <HourlyTrendChart
          hourly={data.hourly}
          title="Upcoming 24-Hour Trajectory"
          subtitle="Hourly modeled air quality trend · Hover or tap any point for wind & concentration"
          hoursToShow={24}
        />

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => onNavigate('planner')}
            className="group flex min-h-[72px] items-center justify-between gap-3 rounded-2xl border border-slate-200/85 bg-white/80 px-5 py-4 text-left backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:border-teal-500/60 hover:bg-white focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-slate-800/85 dark:bg-slate-900/75 dark:hover:bg-slate-800/80"
          >
            <div className="flex items-start gap-3">
              <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-teal-700 dark:text-teal-300" />
              <div>
                <p className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  Plan My Day
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Match runs &amp; commutes to cleaner hours
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-teal-700 transition-transform group-hover:translate-x-0.5 dark:text-teal-300" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('advisor')}
            className="group flex min-h-[72px] items-center justify-between gap-3 rounded-2xl border border-slate-200/85 bg-white/80 px-5 py-4 text-left backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:border-teal-500/60 hover:bg-white focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-slate-800/85 dark:bg-slate-900/75 dark:hover:bg-slate-800/80"
          >
            <div className="flex items-start gap-3">
              <MessageSquareText className="mt-0.5 h-5 w-5 shrink-0 text-teal-700 dark:text-teal-300" />
              <div>
                <p className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  Ask AI Advisor
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Live Gemini insights grounded in {data.location.name}
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-teal-700 transition-transform group-hover:translate-x-0.5 dark:text-teal-300" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="group flex min-h-[72px] items-center justify-between gap-3 rounded-2xl border border-slate-200/85 bg-white/80 px-5 py-4 text-left backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:border-teal-500/60 hover:bg-white focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-slate-800/85 dark:bg-slate-900/75 dark:hover:bg-slate-800/80"
          >
            <div className="flex items-start gap-3">
              <Compass className="mt-0.5 h-5 w-5 shrink-0 text-teal-700 dark:text-teal-300" />
              <div>
                <p className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  Compare Cities
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Side-by-side Indian &amp; global benchmarks
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-teal-700 transition-transform group-hover:translate-x-0.5 dark:text-teal-300" />
          </button>
        </div>
      </div>

      {/* Mobile appearance switcher */}
      <div className="flex items-center justify-between rounded-2xl border border-slate-200/85 bg-white/80 px-4 py-3 backdrop-blur-sm dark:border-slate-800/85 dark:bg-slate-900/80 md:hidden">
        <span className="text-xs text-slate-600 dark:text-slate-400">Display Appearance</span>
        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
          <span>{theme === 'light' ? 'Switch to Dark' : 'Switch to Light'}</span>
        </button>
      </div>
    </div>
  );
};
