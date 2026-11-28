import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import type { AqiStandard } from './types/airQuality';
import type { ActivityType, SensitivityGroup } from './types/decision';
import { useAirQuality } from './hooks/useAirQuality';
import { useTheme } from './hooks/useTheme';
import { evaluateActivityDecision } from './services/decision/decisionEngine';
import { AppShell, type AppSection } from './components/layout/AppShell';
import type { FooterNavSection } from './components/layout/StickyRevealFooter';
import { LocationModal } from './components/layout/LocationModal';
import { AirflowLoader } from './components/ui/AirflowLoader';
import { ToastContainer } from './components/ui/Toast';
import { LandingView } from './features/landing/LandingView';
import { HomeView } from './features/dashboard/HomeView';
import { AdvisorView } from './features/advisor/AdvisorView';
import { PlannerView } from './features/planner/PlannerView';
import { ForecastView } from './features/forecast/ForecastView';
import { ExploreView } from './features/explore/ExploreView';
import { LearnView } from './features/learn/LearnView';

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const {
    location,
    data,
    loading,
    refreshing,
    error,
    detectingGps,
    geoDeclined,
    toasts,
    dismissToast,
    selectLocation,
    requestCurrentLocation,
    retry,
  } = useAirQuality();

  const [showLanding, setShowLanding] = useState<boolean>(true);
  const [activeSection, setActiveSection] = useState<AppSection>('home');
  const [learnTopicSlug, setLearnTopicSlug] = useState<string | null>(null);
  const [locationModalOpen, setLocationModalOpen] = useState(false);

  const [selectedStandard, setSelectedStandard] = useState<AqiStandard>(() =>
    location.isIndia ? 'IN_NAQI' : 'US_AQI'
  );
  const [activity, setActivity] = useState<ActivityType>('walking');
  const [sensitivity, setSensitivity] = useState<SensitivityGroup>('general');

  // Keep selected display standard aligned with location/data changes (re-syncs to primaryAqi.standard when data updates)
  useEffect(() => {
    if (data) {
      setSelectedStandard(data.primaryAqi.standard);
    } else {
      setSelectedStandard(location.isIndia ? 'IN_NAQI' : 'US_AQI');
    }
  }, [location.id, location.isIndia, data]);

  const handleOpenLearnTopic = useCallback((slug?: string) => {
    setLearnTopicSlug(slug ?? 'pm2_5');
    setShowLanding(false);
    setActiveSection('learn');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSelectSection = useCallback((section: AppSection) => {
    setShowLanding(false);
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleFooterOrLandingNav = useCallback((target: FooterNavSection) => {
    if (target === 'landing') {
      setShowLanding(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setShowLanding(false);
    setActiveSection(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const currentDecision = useMemo(() => {
    if (!data) {
      return evaluateActivityDecision({
        aqiValue: null,
        aqiStandard: 'US_AQI',
        pm25: null,
        pm10: null,
        no2: null,
        o3: null,
        so2: null,
        co: null,
        dominantPollutant: null,
        freshness: 'unknown',
        dataType: 'modeled',
        activity,
        intensity:
          activity === 'running' || activity === 'cycling' || activity === 'outdoor_sports'
            ? 'vigorous'
            : 'moderate',
        durationMinutes: 45,
        sensitivity,
        windSpeedKmh: null,
        trendDirection: 'insufficient',
      });
    }

    // Anchor sparse-pollutant fallback on US_AQI so changing display standard tabs never alters activity risk verdicts
    const decisionBaseIndex =
      data.availableIndices.US_AQI.value !== null
        ? data.availableIndices.US_AQI
        : data.primaryAqi;
    const intensity =
      activity === 'running' || activity === 'cycling' || activity === 'outdoor_sports'
        ? 'vigorous'
        : activity === 'commute' || activity === 'school_college'
          ? 'low'
          : 'moderate';

    return evaluateActivityDecision({
      aqiValue: decisionBaseIndex.value,
      aqiStandard: decisionBaseIndex.standard,
      pm25: data.pollutants.pm2_5.value,
      pm10: data.pollutants.pm10.value,
      no2: data.pollutants.no2.value,
      o3: data.pollutants.o3.value,
      so2: data.pollutants.so2.value,
      co: data.pollutants.co.value,
      dominantPollutant: data.dominantPollutant,
      freshness: data.provenance.freshness,
      dataType: data.provenance.dataType,
      activity,
      intensity,
      durationMinutes: 45,
      sensitivity,
      windSpeedKmh: data.weather.windSpeedKmh,
      trendDirection: data.trend.direction,
    });
  }, [data, activity, sensitivity]);

  const activeSeverity =
    data?.availableIndices[selectedStandard]?.category?.severityLevel ??
    data?.primaryAqi.category?.severityLevel ??
    2;

  const activeIndexObj = data
    ? (data.availableIndices[selectedStandard] ?? data.primaryAqi)
    : null;

  return (
    <>
      {showLanding ? (
        <LandingView
          currentLocation={location}
          currentAqiValue={activeIndexObj?.value ?? null}
          currentAqiCategory={activeIndexObj?.category?.label ?? null}
          currentAqiStandard={activeIndexObj?.standard}
          onExploreWorkspace={() => handleSelectSection('home')}
          onSelectSection={handleFooterOrLandingNav}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
      ) : (
        <AppShell
          activeSection={activeSection}
          onSelectSection={handleSelectSection}
          onOpenLanding={() => {
            setShowLanding(true);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          location={location}
          onOpenLocationModal={() => setLocationModalOpen(true)}
          theme={theme}
          onToggleTheme={toggleTheme}
          severityLevel={activeSeverity}
        >
          {loading && !data && activeSection !== 'explore' && activeSection !== 'learn' ? (
            <AirflowLoader label={`Loading atmospheric intelligence for ${location.name}…`} />
          ) : error && !data && activeSection !== 'explore' && activeSection !== 'learn' ? (
            <div
              role="alert"
              className="mx-auto max-w-xl rounded-3xl border border-rose-200 bg-white p-6 text-center shadow-[0_10px_30px_rgba(17,22,63,0.06)] dark:border-rose-900/60 dark:bg-[#11163F] sm:p-8"
            >
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <h1 className="mt-4 font-display text-xl font-bold text-[#11163F] dark:text-white">
                Unable to load air quality data
              </h1>
              <p className="mt-2 text-sm text-[#68748A] dark:text-[#C9DFFF]/80">{error}</p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={retry}
                  className="bc-btn-primary inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#11163F] px-6 py-2.5 text-sm font-semibold text-white dark:bg-[#EAF3FF] dark:text-[#11163F]"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>Retry</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLocationModalOpen(true)}
                  className="bc-btn-secondary inline-flex min-h-[44px] items-center rounded-full border border-[#C9DFFF] bg-white px-5 py-2.5 text-sm font-semibold text-[#11163F] hover:bg-[#EAF3FF] dark:border-[#24326B] dark:bg-[#192359] dark:text-white dark:hover:bg-[#222F70]"
                >
                  Change City
                </button>
              </div>
            </div>
          ) : (
            <>
              {activeSection === 'home' && data && (
                <HomeView
                  data={data}
                  selectedStandard={selectedStandard}
                  onSelectStandard={setSelectedStandard}
                  decision={currentDecision}
                  activity={activity}
                  sensitivity={sensitivity}
                  onChangeActivity={setActivity}
                  onChangeSensitivity={setSensitivity}
                  onRefresh={retry}
                  refreshing={refreshing}
                  onDetectGps={requestCurrentLocation}
                  detectingGps={detectingGps}
                  geoDeclined={geoDeclined}
                  onNavigate={handleSelectSection}
                  onOpenLearnTopic={handleOpenLearnTopic}
                  theme={theme}
                  onToggleTheme={toggleTheme}
                />
              )}

              {activeSection === 'advisor' && data && (
                <AdvisorView
                  data={data}
                  decision={currentDecision}
                  activity={activity}
                  sensitivity={sensitivity}
                />
              )}

              {activeSection === 'planner' && data && (
                <PlannerView
                  data={data}
                  sensitivity={sensitivity}
                  onChangeSensitivity={setSensitivity}
                />
              )}

              {activeSection === 'forecast' && data && (
                <ForecastView data={data} onOpenLearnTopic={handleOpenLearnTopic} />
              )}

              {activeSection === 'explore' && (
                <ExploreView
                  currentLocation={location}
                  onSwitchLocation={(loc) => {
                    selectLocation(loc);
                    handleSelectSection('home');
                  }}
                  onOpenLearnTopic={handleOpenLearnTopic}
                />
              )}

              {activeSection === 'learn' && (
                <LearnView
                  initialTopicSlug={learnTopicSlug}
                  onClearInitialTopic={() => setLearnTopicSlug(null)}
                  onBackToDashboard={() => handleSelectSection('home')}
                />
              )}
            </>
          )}
        </AppShell>
      )}

      <LocationModal
        open={locationModalOpen}
        onClose={() => setLocationModalOpen(false)}
        currentLocation={location}
        onSelectLocation={selectLocation}
        onDetectGps={requestCurrentLocation}
        detectingGps={detectingGps}
        geoDeclined={geoDeclined}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
