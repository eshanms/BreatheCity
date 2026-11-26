import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import type { AqiStandard } from './types/airQuality';
import type { ActivityType, SensitivityGroup } from './types/decision';
import { useAirQuality } from './hooks/useAirQuality';
import { useTheme } from './hooks/useTheme';
import { evaluateActivityDecision } from './services/decision/decisionEngine';
import { AppShell, type AppSection } from './components/layout/AppShell';
import { LocationModal } from './components/layout/LocationModal';
import { AirflowLoader } from './components/ui/AirflowLoader';
import { ToastContainer } from './components/ui/Toast';
import { HomeView } from './features/dashboard/HomeView';
import { AdvisorView } from './features/advisor/AdvisorView';
import { PlannerView } from './features/planner/PlannerView';
import { ForecastView } from './features/forecast/ForecastView';
import { ExploreView } from './features/explore/ExploreView';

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

  const [activeSection, setActiveSection] = useState<AppSection>('home');
  const [locationModalOpen, setLocationModalOpen] = useState(false);

  const [selectedStandard, setSelectedStandard] = useState<AqiStandard>(() =>
    location.isIndia ? 'IN_NAQI' : 'US_AQI'
  );
  const [activity, setActivity] = useState<ActivityType>('walking');
  const [sensitivity, setSensitivity] = useState<SensitivityGroup>('general');

  // Sync preferred default standard when location switches between India and global
  useEffect(() => {
    if (data) {
      setSelectedStandard(data.primaryAqi.standard);
    } else {
      setSelectedStandard(location.isIndia ? 'IN_NAQI' : 'US_AQI');
    }
  }, [location.id, location.isIndia, data]);

  const currentDecision = useMemo(() => {
    if (!data) {
      return evaluateActivityDecision({
        aqiValue: null,
        aqiStandard: selectedStandard,
        pm25: null,
        pm10: null,
        no2: null,
        o3: null,
        dominantPollutant: null,
        freshness: 'unknown',
        dataType: 'modeled',
        activity,
        intensity: activity === 'running' || activity === 'cycling' || activity === 'outdoor_sports' ? 'vigorous' : 'moderate',
        durationMinutes: 45,
        sensitivity,
        windSpeedKmh: null,
        trendDirection: 'insufficient',
      });
    }

    const activeIdx = data.availableIndices[selectedStandard] ?? data.primaryAqi;
    const intensity =
      activity === 'running' || activity === 'cycling' || activity === 'outdoor_sports'
        ? 'vigorous'
        : activity === 'commute' || activity === 'school_college'
          ? 'low'
          : 'moderate';

    return evaluateActivityDecision({
      aqiValue: activeIdx.value,
      aqiStandard: activeIdx.standard,
      pm25: data.pollutants.pm2_5.value,
      pm10: data.pollutants.pm10.value,
      no2: data.pollutants.no2.value,
      o3: data.pollutants.o3.value,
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
  }, [data, selectedStandard, activity, sensitivity]);

  const activeSeverity =
    data?.availableIndices[selectedStandard]?.category?.severityLevel ??
    data?.primaryAqi.category?.severityLevel ??
    2;

  return (
    <>
      <AppShell
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        location={location}
        onOpenLocationModal={() => setLocationModalOpen(true)}
        theme={theme}
        onToggleTheme={toggleTheme}
        severityLevel={activeSeverity}
      >
        {loading && !data && activeSection !== 'explore' ? (
          <AirflowLoader label={`Loading atmospheric intelligence for ${location.name}…`} />
        ) : error && !data && activeSection !== 'explore' ? (
          <div
            role="alert"
            className="mx-auto max-w-xl rounded-2xl border border-rose-200 bg-white p-6 text-center dark:border-rose-900/60 dark:bg-slate-900 sm:p-8"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="mt-4 font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
              Unable to load air quality data
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{error}</p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={retry}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Retry</span>
              </button>
              <button
                type="button"
                onClick={() => setLocationModalOpen(true)}
                className="inline-flex min-h-[44px] items-center rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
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
                onNavigate={setActiveSection}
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

            {activeSection === 'forecast' && data && <ForecastView data={data} />}

            {activeSection === 'explore' && (
              <ExploreView
                currentLocation={location}
                onSwitchLocation={(loc) => {
                  selectLocation(loc);
                  setActiveSection('home');
                }}
              />
            )}
          </>
        )}
      </AppShell>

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
