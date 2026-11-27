import React from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  Compass,
  MapPin,
  MessageSquareText,
  Moon,
  RefreshCw,
  Sun,
} from 'lucide-react';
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
import { RevealSection } from '../../components/ui/RevealSection';
import { InfoTrigger } from '../../components/ui/InfoTrigger';
import { formatCityLocalTime } from '../../services/air-quality/normalizer';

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
  onOpenLearnTopic?: (slug?: string) => void;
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
  onOpenLearnTopic,
  theme,
  onToggleTheme,
}) => {
  const formattedTime = formatCityLocalTime(
    data.provenance.timestampIso,
    data.location.timezone
  );

  const freshnessLabel =
    data.provenance.freshness === 'fresh'
      ? `Fresh${data.provenance.ageMinutes !== null ? ` · ${data.provenance.ageMinutes}m ago` : ''}`
      : data.provenance.freshness === 'aging'
        ? `Aging · ${data.provenance.ageMinutes}m ago`
        : data.provenance.freshness === 'stale'
          ? `Stale · ${data.provenance.ageMinutes}m ago`
          : 'Freshness unknown';

  return (
    <div className={`space-y-8 transition-opacity duration-200 ${refreshing ? 'opacity-85' : 'opacity-100'}`}>
      <OnboardingBanner
        onDetectGps={onDetectGps}
        detectingGps={detectingGps}
        geoDeclined={geoDeclined}
      />

      {/* Editorial Breadcrumb + Hero Header matching design reference */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <p className="font-medium text-[#68748A] dark:text-[#C9DFFF]/75">
            Home / <span className="font-semibold text-[#11163F] dark:text-white">Air overview</span>
          </p>
          <span className="bc-badge-enter rounded-full border border-[#C9DFFF] bg-white/80 px-3 py-1 text-[11px] font-medium text-[#68748A] dark:border-[#24326B] dark:bg-[#11163F]/80 dark:text-[#C9DFFF]/80">
            {data.provenance.dataType === 'measured'
              ? 'Measured station feed'
              : data.provenance.isCached
                ? `Cached modeled feed · Updated ${formattedTime}`
                : `Modeled regional feed · Updated ${formattedTime}`}
          </span>
        </div>

        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="bc-title-enter font-display text-3xl font-extrabold tracking-tight text-[#11163F] dark:text-white sm:text-4xl">
              Your air, made actionable.
            </h1>
            <p className="mt-1 text-sm text-[#68748A] dark:text-[#C9DFFF]/80">
              A calm view of the conditions that shape your day.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="bc-card-hover flex items-center gap-2.5 rounded-2xl border border-[#DCEBFF] bg-white px-4 py-2.5 shadow-[0_6px_20px_rgba(17,22,63,0.04)] dark:border-[#24326B] dark:bg-[#11163F]">
              <MapPin className="h-4 w-4 text-[#2563EB] dark:text-[#93C5FD]" />
              <div>
                <p className="font-display text-xs font-bold text-[#11163F] dark:text-white">
                  {data.location.name}
                  {data.location.country ? `, ${data.location.country}` : ''}
                </p>
                <p className="text-[11px] text-[#68748A] dark:text-[#C9DFFF]/75">
                  {data.location.stateOrRegion ?? 'Selected city'}
                </p>
              </div>
            </div>

            <div className="text-right text-xs">
              <p className="text-[#68748A] dark:text-[#C9DFFF]/75">
                {data.provenance.providerName}
              </p>
              <p className="font-mono font-semibold text-[#11163F] dark:text-white">
                Updated {formattedTime}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Primary 2-Column Hero Cards: AQI Overview (7 cols) + Health Decision (5 cols) */}
      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <AqiGauge
            data={data}
            selectedStandard={selectedStandard}
            onSelectStandard={onSelectStandard}
            onRefresh={onRefresh}
            refreshing={refreshing}
            onOpenLearnTopic={onOpenLearnTopic}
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
            onOpenLearnTopic={onOpenLearnTopic}
            onNavigate={onNavigate}
          />
        </div>
      </div>

      {/* Pollutant Breakdown */}
      <RevealSection delayMs={30}>
        {(() => {
          const activeIdx = data.availableIndices[selectedStandard] ?? data.primaryAqi;
          const activeDominant =
            activeIdx.dominantPollutant !== undefined
              ? activeIdx.dominantPollutant
              : activeIdx.standard === data.primaryAqi.standard
                ? data.dominantPollutant
                : null;
          return (
            <PollutantGrid
              pollutants={data.pollutants}
              dominantPollutant={activeDominant}
              selectedStandard={selectedStandard}
              standardSubIndices={activeIdx.subIndices}
              onOpenLearnTopic={onOpenLearnTopic}
            />
          );
        })()}
      </RevealSection>

      {/* Lower Split: Air Quality Trend (Left) + Weather Context & Data Transparency (Right) */}
      <RevealSection delayMs={50}>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <HourlyTrendChart
              hourly={data.hourly}
              title="Air quality trend"
              subtitle="Hourly modeled pattern · Hover or tap any point for wind & concentration"
              hoursToShow={24}
            />
          </div>

          <div className="flex flex-col gap-5 lg:col-span-5">
            <WeatherStrip weather={data.weather} />

            {/* Data Transparency Card matching design reference */}
            <section
              aria-label="Data transparency"
              className="bc-card-hover flex flex-1 flex-col justify-between rounded-3xl border border-[#DCEBFF] bg-white p-6 shadow-[0_10px_30px_rgba(17,22,63,0.045)] dark:border-[#24326B] dark:bg-[#11163F]/95"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-extrabold text-[#11163F] dark:text-white">
                      Data transparency
                    </h2>
                    <p className="text-xs text-[#68748A] dark:text-[#C9DFFF]/75">
                      Know what shaped this view
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onRefresh}
                    disabled={refreshing}
                    className="bc-btn-secondary inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#DCEBFF] bg-[#EAF3FF]/60 px-3 py-1 text-xs font-semibold text-[#11163F] hover:border-[#93C5FD] hover:bg-[#DCEBFF] disabled:opacity-50 dark:border-[#24326B] dark:bg-[#192359] dark:text-white"
                  >
                    <RefreshCw className={`h-3 w-3 ${refreshing ? 'animate-spin' : ''}`} />
                    <span>{refreshing ? 'Refreshing' : 'Refresh'}</span>
                  </button>
                </div>

                <dl className="mt-4 divide-y divide-[#EAF3FF] text-xs dark:divide-[#24326B]">
                  <div className="flex items-center justify-between gap-3 py-2.5">
                    <dt className="font-semibold text-[#11163F] dark:text-white">
                      Environmental estimate
                    </dt>
                    <dd className="text-right text-[#68748A] dark:text-[#C9DFFF]/80">
                      {data.provenance.providerName}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-2.5">
                    <dt className="font-semibold text-[#11163F] dark:text-white">
                      Station observation
                    </dt>
                    <dd className="text-right text-[#68748A] dark:text-[#C9DFFF]/80">
                      {data.provenance.dataType === 'measured'
                        ? 'Ground monitoring station'
                        : 'Modeled regional grid'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-2.5">
                    <dt className="inline-flex items-center gap-1.5 font-semibold text-[#11163F] dark:text-white">
                      <span>Freshness</span>
                      <InfoTrigger
                        topicId="data-freshness"
                        label="Explain reading freshness"
                        onOpenLearnTopic={onOpenLearnTopic}
                      />
                    </dt>
                    <dd
                      className={`text-right font-medium ${
                        data.provenance.freshness === 'fresh'
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : data.provenance.freshness === 'stale'
                            ? 'text-amber-700 dark:text-amber-300'
                            : 'text-[#68748A] dark:text-[#C9DFFF]/80'
                      }`}
                    >
                      {freshnessLabel} · {formattedTime}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-2.5">
                    <dt className="font-semibold text-[#11163F] dark:text-white">Coverage</dt>
                    <dd className="text-right text-[#68748A] dark:text-[#C9DFFF]/80">
                      City-level regional grid
                    </dd>
                  </div>
                </dl>
              </div>
            </section>
          </div>
        </div>
      </RevealSection>

      {/* Pathway Cards to Platform Features */}
      <RevealSection delayMs={70}>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => onNavigate('planner')}
            className="bc-card-interactive group flex min-h-[76px] items-center justify-between gap-3 rounded-2xl border border-[#DCEBFF] bg-white px-5 py-4 text-left shadow-[0_6px_20px_rgba(17,22,63,0.035)] focus-visible:outline-2 focus-visible:outline-[#11163F] dark:border-[#24326B] dark:bg-[#11163F]/95"
          >
            <div className="flex items-start gap-3">
              <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-[#2563EB] transition-transform duration-200 group-hover:scale-110 dark:text-[#93C5FD]" />
              <div>
                <p className="font-display text-sm font-bold text-[#11163F] dark:text-white">
                  Plan My Day
                </p>
                <p className="mt-0.5 text-xs text-[#68748A] dark:text-[#C9DFFF]/75">
                  Match runs &amp; errands to cleaner windows
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-[#11163F] transition-transform duration-200 group-hover:translate-x-1 dark:text-[#93C5FD]" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('advisor')}
            className="bc-card-interactive group flex min-h-[76px] items-center justify-between gap-3 rounded-2xl border border-[#DCEBFF] bg-white px-5 py-4 text-left shadow-[0_6px_20px_rgba(17,22,63,0.035)] focus-visible:outline-2 focus-visible:outline-[#11163F] dark:border-[#24326B] dark:bg-[#11163F]/95"
          >
            <div className="flex items-start gap-3">
              <MessageSquareText className="mt-0.5 h-5 w-5 shrink-0 text-[#2563EB] transition-transform duration-200 group-hover:scale-110 dark:text-[#93C5FD]" />
              <div>
                <p className="font-display text-sm font-bold text-[#11163F] dark:text-white">
                  Ask AI Advisor
                </p>
                <p className="mt-0.5 text-xs text-[#68748A] dark:text-[#C9DFFF]/75">
                  Grounded Gemini guidance for {data.location.name}
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-[#11163F] transition-transform duration-200 group-hover:translate-x-1 dark:text-[#93C5FD]" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="bc-card-interactive group flex min-h-[76px] items-center justify-between gap-3 rounded-2xl border border-[#DCEBFF] bg-white px-5 py-4 text-left shadow-[0_6px_20px_rgba(17,22,63,0.035)] focus-visible:outline-2 focus-visible:outline-[#11163F] dark:border-[#24326B] dark:bg-[#11163F]/95"
          >
            <div className="flex items-start gap-3">
              <Compass className="mt-0.5 h-5 w-5 shrink-0 text-[#2563EB] transition-transform duration-200 group-hover:scale-110 dark:text-[#93C5FD]" />
              <div>
                <p className="font-display text-sm font-bold text-[#11163F] dark:text-white">
                  Explore 3D Earth
                </p>
                <p className="mt-0.5 text-xs text-[#68748A] dark:text-[#C9DFFF]/75">
                  Inspect Indian &amp; global cities on the globe
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-[#11163F] transition-transform duration-200 group-hover:translate-x-1 dark:text-[#93C5FD]" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('learn')}
            className="bc-card-interactive group flex min-h-[76px] items-center justify-between gap-3 rounded-2xl border border-[#DCEBFF] bg-white px-5 py-4 text-left shadow-[0_6px_20px_rgba(17,22,63,0.035)] focus-visible:outline-2 focus-visible:outline-[#11163F] dark:border-[#24326B] dark:bg-[#11163F]/95"
          >
            <div className="flex items-start gap-3">
              <BookOpen className="mt-0.5 h-5 w-5 shrink-0 text-[#2563EB] transition-transform duration-200 group-hover:scale-110 dark:text-[#93C5FD]" />
              <div>
                <p className="font-display text-sm font-bold text-[#11163F] dark:text-white">
                  Learn &amp; Discover
                </p>
                <p className="mt-0.5 text-xs text-[#68748A] dark:text-[#C9DFFF]/75">
                  Pollutants, sources, health &amp; clean-air actions
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-[#11163F] transition-transform duration-200 group-hover:translate-x-1 dark:text-[#93C5FD]" />
          </button>
        </div>
      </RevealSection>

      {/* Mobile appearance switcher */}
      <div className="flex items-center justify-between rounded-2xl border border-[#DCEBFF] bg-white px-4 py-3 dark:border-[#24326B] dark:bg-[#11163F] md:hidden">
        <span className="text-xs text-[#68748A] dark:text-[#C9DFFF]/80">Display Appearance</span>
        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-[#11163F] hover:bg-[#EAF3FF] dark:text-white dark:hover:bg-[#192359]"
        >
          {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
          <span>{theme === 'light' ? 'Dark Atmosphere' : 'Icy Daylight'}</span>
        </button>
      </div>
    </div>
  );
};
