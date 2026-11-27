export type ContextualHelpTopicId =
  | 'what-is-aqi'
  | 'what-is-pm25'
  | 'modeled-data'
  | 'naqi-vs-us-aqi'
  | 'decision-outcomes'
  | 'data-freshness'
  | 'forecast-uncertainty'
  | 'pollutant-pm2_5'
  | 'pollutant-pm10'
  | 'pollutant-no2'
  | 'pollutant-o3'
  | 'pollutant-co'
  | 'pollutant-so2'
  | 'pollutant-nh3';

export interface ContextualHelpEntry {
  id: ContextualHelpTopicId;
  title: string;
  subtitle: string;
  plainExplanation: string;
  practicalExample: string;
  unitOrScale?: string;
  learnTopicSlug?: string;
}

export const CONTEXTUAL_HELP_ENTRIES: Record<ContextualHelpTopicId, ContextualHelpEntry> = {
  'what-is-aqi': {
    id: 'what-is-aqi',
    title: 'What is the Air Quality Index (AQI)?',
    subtitle: 'A single normalized scale translating complex pollutant mixtures',
    plainExplanation:
      'An AQI converts concentrations of several regulated air pollutants into one readable score. The overall index equals the highest individual sub-index among available pollutants at that time.',
    practicalExample:
      'If PM2.5 corresponds to an AQI of 165 while NO2 is at 42, the reported AQI is 165 and PM2.5 is identified as the dominant pollutant.',
    unitOrScale: 'Indian NAQI: 0–500 (6 categories) · US EPA AQI: 0–500 (6 categories) · EU EAQI: 0–100+ band scale',
    learnTopicSlug: 'pm2_5',
  },
  'what-is-pm25': {
    id: 'what-is-pm25',
    title: 'What is PM2.5?',
    subtitle: 'Fine inhalable particulate matter <= 2.5 micrometres',
    plainExplanation:
      'PM2.5 refers to airborne liquid droplets and solid particles smaller than 2.5 micrometres—roughly 30 times narrower than a human hair. Because of their tiny size, they bypass upper nasal filtration, reach deep lung alveoli, and are linked with both respiratory and cardiovascular risks.',
    practicalExample:
      'Winter thermal inversions, heavy traffic, or biomass smoke often push PM2.5 sharply above the CPCB 24-hour Satisfactory limit (60 µg/m³) even when sky visibility looks mildly hazy.',
    unitOrScale: 'Measured in micrograms per cubic metre (µg/m³). WHO 24-hour guideline: 15 µg/m³.',
    learnTopicSlug: 'pm2_5',
  },
  'modeled-data': {
    id: 'modeled-data',
    title: 'Modeled Regional Grid vs. Ground Station',
    subtitle: 'Understanding atmospheric model resolution',
    plainExplanation:
      'BreatheCity retrieves live regional atmospheric chemistry forecasts and assimilations from Open-Meteo / Copernicus CAMS. Unlike a single roadside physical monitor, modeled grid values represent conditions averaged across a regional atmospheric cell.',
    practicalExample:
      'A busy intersection or active construction site can experience higher short-range dust or tailpipe spikes than the surrounding grid average.',
    unitOrScale: 'Labelled "Modeled Regional Grid" explicitly whenever station telemetry is absent.',
    learnTopicSlug: 'pm2_5',
  },
  'naqi-vs-us-aqi': {
    id: 'naqi-vs-us-aqi',
    title: 'Indian NAQI vs. US AQI vs. EU AQI',
    subtitle: 'Why index numbers differ for identical air concentrations',
    plainExplanation:
      'Each agency maps pollutant concentrations onto its own health breakpoints and averaging windows. Indian NAQI (24h Est.) is calculated locally from trailing 24-hour (PM2.5, PM10, NO2, SO2) and 8-hour (CO, O3) modeled rolling averages—and falls back to US EPA AQI when rolling history is incomplete. European AQI reflects hourly EEA bands rather than long-term annual or 24-hour regulatory exposure limits.',
    practicalExample:
      'At 60 µg/m³ PM2.5, Indian NAQI scores 100 ("Satisfactory") while US EPA AQI is higher ("Unhealthy"). Switching the display standard changes the index gauge only; safety decisions always assess underlying pollutant concentrations directly.',
    unitOrScale: 'Switch anytime using the segmented selector beside the dial.',
    learnTopicSlug: 'pm2_5',
  },
  'decision-outcomes': {
    id: 'decision-outcomes',
    title: 'How the Decision Engine Verdicts Work',
    subtitle: 'GO · CAUTION · MODIFY · POSTPONE',
    plainExplanation:
      'The deterministic decision engine evaluates 1-hour modeled concentrations of PM2.5, PM10, O3, NO2, SO2, and CO on monotonic 0–500 risk curves anchored to the highest-risk pollutant—independent of which AQI display tab is selected—then adjusts for sensitivity profile, exertion intensity, duration, calm wind dispersion, and worsening trends.',
    practicalExample:
      'Even if PM2.5 is low, a high ozone or coarse dust reading drives the verdict up to CAUTION, MODIFY, or POSTPONE for vigorous or sensitive exposure.',
    unitOrScale: 'Calculated deterministically on-device—independent of AI uptime.',
  },
  'data-freshness': {
    id: 'data-freshness',
    title: 'Reading Timestamp & Freshness',
    subtitle: 'How current is the environmental telemetry?',
    plainExplanation:
      'Freshness indicates how many minutes have elapsed since the latest hourly atmospheric model timestamp matched to your city’s local timezone, and identifies when a recent 10-minute local cache entry is displayed.',
    practicalExample:
      'Fresh (< 90 min) means current-hour alignment; Aging or Stale (> 3 hours) alerts you to refresh before relying on short-notice outdoor decisions.',
    unitOrScale: 'Synced automatically to city timezone · Local manual refresh always available',
  },
  'forecast-uncertainty': {
    id: 'forecast-uncertainty',
    title: 'Why Hourly Forecasts Have Uncertainty',
    subtitle: 'Atmospheric dispersion & illustrative uncertainty band',
    plainExplanation:
      'Air quality forecasts model wind dispersion, boundary-layer mixing, sunlight chemistry, and regional emissions. The shaded band on the forecast chart is an illustrative heuristic range (±7% near the current hour widening to ±25% over 48–72 hours)—not a statistical confidence interval or an official Copernicus CAMS ensemble spread.',
    practicalExample:
      'Use forecast windows to choose lower-exposure parts of the day, and re-check current modeled conditions right before heading out.',
    unitOrScale: '48–72h modeled horizon via Open-Meteo / CAMS · Heuristic ±7%–±25% illustrative range',
  },
  'pollutant-pm2_5': {
    id: 'pollutant-pm2_5',
    title: 'PM2.5 — Fine Particulate Matter',
    subtitle: 'Particles <= 2.5 µm across combustion & secondary haze',
    plainExplanation:
      'Combustion of vehicle fuel, coal, biomass, and chemical reactions in urban sunlight create fine suspended particles that travel deep into lung tissue.',
    practicalExample:
      'During elevated PM2.5 (> 60 µg/m³), lowering exercise intensity and choosing well-fitted N95/FFP2 masks reduces inhaled dose.',
    unitOrScale: 'µg/m³ · CPCB 24h Satisfactory: 60 µg/m³',
    learnTopicSlug: 'pm2_5',
  },
  'pollutant-pm10': {
    id: 'pollutant-pm10',
    title: 'PM10 — Coarse Particulate Matter',
    subtitle: 'Particles <= 10 µm including road and construction dust',
    plainExplanation:
      'Includes dust kicked up by tires on dry roads, construction sites, soil erosion, and coarser industrial particles. Irritates eyes, throat, and upper airways.',
    practicalExample:
      'Dry, windy afternoons near unpaved roads often raise PM10 even when morning traffic soot settles.',
    unitOrScale: 'µg/m³ · CPCB 24h Satisfactory: 100 µg/m³',
    learnTopicSlug: 'pm10',
  },
  'pollutant-no2': {
    id: 'pollutant-no2',
    title: 'NO2 — Nitrogen Dioxide',
    subtitle: 'Traffic-corridor combustion gas',
    plainExplanation:
      'Emitted directly from vehicles, diesel generators, and fuel combustion. Peaks sharply along dense arterial roads during rush hours and irritates airway linings.',
    practicalExample:
      'Jogging on a tree-lined park path one block away from a busy highway noticeably lowers NO2 exposure.',
    unitOrScale: 'µg/m³ · CPCB 24h Satisfactory: 80 µg/m³',
    learnTopicSlug: 'no2',
  },
  'pollutant-o3': {
    id: 'pollutant-o3',
    title: 'O3 — Ground-Level Ozone',
    subtitle: 'Sunlight-driven secondary oxidant',
    plainExplanation:
      'Unlike protective upper-atmosphere ozone, ground-level ozone forms when vehicle/industrial emissions react under strong afternoon sunlight. High concentrations tighten airways during deep breathing.',
    practicalExample:
      'On sunny days with low particle haze, ozone can peak mid-afternoon even if early morning readings were low.',
    unitOrScale: 'µg/m³ · CPCB 8h Satisfactory: 100 µg/m³',
    learnTopicSlug: 'o3',
  },
  'pollutant-co': {
    id: 'pollutant-co',
    title: 'CO — Carbon Monoxide',
    subtitle: 'Colorless gas from incomplete fuel combustion',
    plainExplanation:
      'Produced by idling engines, traffic congestion, and poorly ventilated biomass or gas burning. Reduces oxygen-carrying capacity in blood when concentrated.',
    practicalExample:
      'Avoid enclosed parking garages, stalled traffic tunnels, and unvented indoor stoves.',
    unitOrScale: 'mg/m³ · CPCB 8h Satisfactory: 2.0 mg/m³',
    learnTopicSlug: 'co',
  },
  'pollutant-so2': {
    id: 'pollutant-so2',
    title: 'SO2 — Sulfur Dioxide',
    subtitle: 'Industrial & sulfur-fuel gas',
    plainExplanation:
      'Released primarily when coal, heavy fuel oil, or sulfur-bearing industrial fuels are burned. Can trigger rapid bronchoconstriction in sensitive individuals.',
    practicalExample:
      'More pronounced downwind of thermal power stations, refineries, or industrial belts.',
    unitOrScale: 'µg/m³ · CPCB 24h Satisfactory: 80 µg/m³',
    learnTopicSlug: 'so2',
  },
  'pollutant-nh3': {
    id: 'pollutant-nh3',
    title: 'NH3 — Ammonia',
    subtitle: 'Precursor gas driving secondary fine haze',
    plainExplanation:
      'Emitted from fertilizers, livestock, and waste sites. On its own it is rarely an acute urban hazard at typical ambient levels, but it reacts with acidic gases to form secondary PM2.5.',
    practicalExample:
      'Agricultural plumes mixing with urban traffic emissions accelerate winter haze formation.',
    unitOrScale: 'µg/m³ · CPCB 24h Satisfactory: 400 µg/m³',
    learnTopicSlug: 'nh3',
  },
};
