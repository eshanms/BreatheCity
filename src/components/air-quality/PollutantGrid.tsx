import React, { useState } from 'react';
import { BookOpen, Info } from 'lucide-react';
import type { AqiStandard, PollutantId, PollutantReading } from '../../types/airQuality';
import type { ContextualHelpTopicId } from '../../data/contextualHelp';
import { InfoTrigger } from '../ui/InfoTrigger';

interface PollutantGridProps {
  pollutants: Record<PollutantId, PollutantReading>;
  dominantPollutant: PollutantId | null;
  selectedStandard?: AqiStandard;
  standardSubIndices?: Partial<Record<PollutantId, number>>;
  onOpenLearnTopic?: (slug?: string) => void;
}

const ORDERED_POLLUTANTS: PollutantId[] = ['pm2_5', 'pm10', 'co', 'no2', 'so2', 'o3', 'nh3'];

const POLLUTANT_EXPLAINER: Record<
  PollutantId,
  { what: string; sources: string; guideline: string; cpcbLimit: number; cpcbPeriod: '24h' | '8h'; shortAvg: string }
> = {
  pm2_5: {
    what: 'Fine inhalable particles under 2.5 µm that penetrate deep into alveoli and enter the bloodstream.',
    sources: 'Vehicle exhaust, biomass & crop burning, power plants, secondary urban haze.',
    guideline: 'CPCB 24h Satisfactory: 60 µg/m³ · WHO 24h AQG: 15 µg/m³ · US EPA 24h Good: 9.0 µg/m³ (displayed card value is modeled 1h).',
    cpcbLimit: 60,
    cpcbPeriod: '24h',
    shortAvg: 'Modeled 1h · fine particles',
  },
  pm10: {
    what: 'Coarse inhalable dust and aerosols under 10 µm that irritate upper airways and eyes.',
    sources: 'Road dust resuspension, construction activity, windblown soil, industrial exhaust.',
    guideline: 'CPCB 24h Satisfactory: 100 µg/m³ · WHO 24h AQG: 45 µg/m³ (displayed card value is modeled 1h).',
    cpcbLimit: 100,
    cpcbPeriod: '24h',
    shortAvg: 'Modeled 1h · coarse particles',
  },
  co: {
    what: 'Carbon monoxide gas that lowers oxygen delivery in the bloodstream at elevated levels.',
    sources: 'Incomplete fuel combustion in congested traffic and indoor heating.',
    guideline: 'CPCB 8h Satisfactory: 2.0 mg/m³ · WHO 24h AQG: 4.0 mg/m³ (displayed card value is modeled 1h).',
    cpcbLimit: 2.0,
    cpcbPeriod: '8h',
    shortAvg: 'Modeled 1h · carbon monoxide',
  },
  no2: {
    what: 'Nitrogen dioxide gas that inflames airway linings and increases respiratory susceptibility.',
    sources: 'Motorized traffic emissions, diesel engines, urban combustion corridors.',
    guideline: 'CPCB 24h Satisfactory: 80 µg/m³ · WHO 24h AQG: 25 µg/m³ · WHO 1h: 200 µg/m³ (displayed value is modeled 1h).',
    cpcbLimit: 80,
    cpcbPeriod: '24h',
    shortAvg: 'Modeled 1h · nitrogen dioxide',
  },
  so2: {
    what: 'Sulfur dioxide gas that can trigger airway constriction, especially in people with asthma.',
    sources: 'Coal and industrial boilers, refineries, and heavy diesel combustion.',
    guideline: 'CPCB 24h Satisfactory: 80 µg/m³ · WHO 24h AQG: 40 µg/m³ (displayed value is modeled 1h).',
    cpcbLimit: 80,
    cpcbPeriod: '24h',
    shortAvg: 'Modeled 1h · sulfur dioxide',
  },
  o3: {
    what: 'Ground-level ozone formed photochemically in sunlight rather than emitted directly.',
    sources: 'Afternoon chemical reactions between traffic NOx and volatile organic compounds.',
    guideline: 'CPCB 8h Satisfactory: 100 µg/m³ · WHO 8h peak: 100 µg/m³ · EEA 1h Fair limit: 100 µg/m³.',
    cpcbLimit: 100,
    cpcbPeriod: '8h',
    shortAvg: 'Modeled 1h · ground-level ozone',
  },
  nh3: {
    what: 'Ammonia gas that reacts with acidic emissions to form secondary fine particulate haze.',
    sources: 'Agricultural fertilizers, livestock, waste treatment, and industrial processes.',
    guideline: 'CPCB 24h Satisfactory benchmark: 400 µg/m³ (not reported by global atmospheric model).',
    cpcbLimit: 400,
    cpcbPeriod: '24h',
    shortAvg: 'Station-only · not in model',
  },
};

function getStandardSubIndexMeta(
  standard: AqiStandard,
  id: PollutantId,
  subIndex: number | null | undefined,
  value: number | null
): {
  barClass: string;
  statusText: string;
  textClass: string;
  barPct: number;
} {
  if (value === null) {
    return {
      barClass: 'bg-[#DCEBFF] dark:bg-[#24326B]',
      statusText: id === 'nh3' ? 'Station-only' : 'Unavailable',
      textClass: 'text-[#68748A] dark:text-[#C9DFFF]/60',
      barPct: 0,
    };
  }

  if (subIndex === null || subIndex === undefined || !Number.isFinite(subIndex)) {
    const unavailableLabel =
      standard === 'EU_EAQI' && id === 'co'
        ? 'Not in EU AQI'
        : standard === 'IN_NAQI'
          ? '24h/8h NAQI unavailable'
          : `${standard === 'US_AQI' ? 'US AQI' : 'EU AQI'} subindex unavailable`;
    return {
      barClass: 'bg-[#DCEBFF] dark:bg-[#24326B]',
      statusText: unavailableLabel,
      textClass: 'text-[#68748A] dark:text-[#C9DFFF]/60',
      barPct: 0,
    };
  }

  if (standard === 'EU_EAQI') {
    const barPct = Math.min(100, Math.max(8, (subIndex / 100) * 100));
    if (subIndex <= 20) {
      return { barClass: 'bg-[#059669]', statusText: `EU AQI ${Math.round(subIndex)} · Good`, textClass: 'text-emerald-700 dark:text-emerald-300', barPct };
    }
    if (subIndex <= 40) {
      return { barClass: 'bg-[#0D9488]', statusText: `EU AQI ${Math.round(subIndex)} · Fair`, textClass: 'text-teal-700 dark:text-teal-300', barPct };
    }
    if (subIndex <= 60) {
      return { barClass: 'bg-[#D97706]', statusText: `EU AQI ${Math.round(subIndex)} · Moderate`, textClass: 'text-[#B45309] dark:text-amber-300', barPct };
    }
    if (subIndex <= 80) {
      return { barClass: 'bg-[#EA580C]', statusText: `EU AQI ${Math.round(subIndex)} · Poor`, textClass: 'text-[#C2410C] dark:text-orange-300', barPct };
    }
    if (subIndex <= 100) {
      return { barClass: 'bg-[#E11D48]', statusText: `EU AQI ${Math.round(subIndex)} · Very Poor`, textClass: 'text-rose-700 dark:text-rose-300', barPct };
    }
    return { barClass: 'bg-[#B91C1C]', statusText: `EU AQI ${Math.round(subIndex)} · Extremely Poor`, textClass: 'text-red-800 dark:text-red-300', barPct };
  }

  if (standard === 'US_AQI') {
    const barPct = Math.min(100, Math.max(8, (subIndex / 300) * 100));
    if (subIndex <= 50) {
      return { barClass: 'bg-[#059669]', statusText: `US AQI ${Math.round(subIndex)} · Good`, textClass: 'text-emerald-700 dark:text-emerald-300', barPct };
    }
    if (subIndex <= 100) {
      return { barClass: 'bg-[#D97706]', statusText: `US AQI ${Math.round(subIndex)} · Moderate`, textClass: 'text-[#B45309] dark:text-amber-300', barPct };
    }
    if (subIndex <= 150) {
      return { barClass: 'bg-[#EA580C]', statusText: `US AQI ${Math.round(subIndex)} · Sensitive Groups`, textClass: 'text-[#C2410C] dark:text-orange-300', barPct };
    }
    if (subIndex <= 200) {
      return { barClass: 'bg-[#E11D48]', statusText: `US AQI ${Math.round(subIndex)} · Unhealthy`, textClass: 'text-rose-700 dark:text-rose-300', barPct };
    }
    if (subIndex <= 300) {
      return { barClass: 'bg-[#B91C1C]', statusText: `US AQI ${Math.round(subIndex)} · Very Unhealthy`, textClass: 'text-red-800 dark:text-red-300', barPct };
    }
    return { barClass: 'bg-[#991B1B]', statusText: `US AQI ${Math.round(subIndex)} · Hazardous`, textClass: 'text-red-900 dark:text-red-200', barPct };
  }

  // IN_NAQI (24h/8h modeled CPCB subindices)
  const barPct = Math.min(100, Math.max(8, (subIndex / 300) * 100));
  if (subIndex <= 50) {
    return { barClass: 'bg-[#059669]', statusText: `NAQI ${Math.round(subIndex)} · Good (24h/8h)`, textClass: 'text-emerald-700 dark:text-emerald-300', barPct };
  }
  if (subIndex <= 100) {
    return { barClass: 'bg-[#0D9488]', statusText: `NAQI ${Math.round(subIndex)} · Satisfactory (24h/8h)`, textClass: 'text-teal-700 dark:text-teal-300', barPct };
  }
  if (subIndex <= 200) {
    return { barClass: 'bg-[#D97706]', statusText: `NAQI ${Math.round(subIndex)} · Moderate (24h/8h)`, textClass: 'text-[#B45309] dark:text-amber-300', barPct };
  }
  if (subIndex <= 300) {
    return { barClass: 'bg-[#EA580C]', statusText: `NAQI ${Math.round(subIndex)} · Poor (24h/8h)`, textClass: 'text-[#C2410C] dark:text-orange-300', barPct };
  }
  if (subIndex <= 400) {
    return { barClass: 'bg-[#E11D48]', statusText: `NAQI ${Math.round(subIndex)} · Very Poor (24h/8h)`, textClass: 'text-rose-700 dark:text-rose-300', barPct };
  }
  return { barClass: 'bg-[#B91C1C]', statusText: `NAQI ${Math.round(subIndex)} · Severe (24h/8h)`, textClass: 'text-red-800 dark:text-red-300', barPct };
}

export const PollutantGrid: React.FC<PollutantGridProps> = ({
  pollutants,
  dominantPollutant,
  selectedStandard = 'IN_NAQI',
  standardSubIndices,
  onOpenLearnTopic,
}) => {
  const [selectedId, setSelectedId] = useState<PollutantId | null>(dominantPollutant ?? 'pm2_5');

  const selectedItem = selectedId ? pollutants[selectedId] : null;
  const selectedInfo = selectedId ? POLLUTANT_EXPLAINER[selectedId] : null;
  const selectedSubIndex =
    selectedId && standardSubIndices ? standardSubIndices[selectedId] ?? null : null;
  const selectedMeta = selectedId && selectedItem
    ? getStandardSubIndexMeta(selectedStandard, selectedId, selectedSubIndex, selectedItem.value)
    : getStandardSubIndexMeta(selectedStandard, 'pm2_5', null, null);
  const helpTopicId: ContextualHelpTopicId = selectedId
    ? (`pollutant-${selectedId}` as ContextualHelpTopicId)
    : 'what-is-pm25';

  return (
    <section aria-labelledby="pollutants-heading" className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2
            id="pollutants-heading"
            className="bc-heading-enter font-display text-lg font-extrabold text-[#11163F] dark:text-white"
          >
            Pollutant breakdown
          </h2>
          <InfoTrigger
            topicId="what-is-pm25"
            label="What is PM2.5 and how are pollutants measured?"
            onOpenLearnTopic={onOpenLearnTopic}
          />
        </div>
        <p className="text-xs text-[#68748A] dark:text-[#C9DFFF]/75">
          Modeled 1-hour concentrations (not 24h/8h regulatory averages) · Select any card for health context
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {ORDERED_POLLUTANTS.map((id) => {
          const item = pollutants[id];
          const info = POLLUTANT_EXPLAINER[id];
          const isDominant = dominantPollutant === id && item.value !== null;
          const isUnavailable = item.value === null;
          const isSelected = selectedId === id;

          const subIndex = standardSubIndices ? standardSubIndices[id] ?? null : null;
          const meta = getStandardSubIndexMeta(selectedStandard, id, subIndex, item.value);
          const barPct = meta.barPct;

          return (
            <button
              key={id}
              type="button"
              onClick={() => setSelectedId((prev) => (prev === id ? null : id))}
              aria-expanded={isSelected}
              className={`bc-pollutant-card group flex flex-col justify-between rounded-2xl border bg-white p-4 text-left shadow-[0_6px_20px_rgba(17,22,63,0.035)] focus-visible:outline-2 focus-visible:outline-[#11163F] dark:bg-[#11163F]/95 ${
                isSelected
                  ? 'border-[#11163F] ring-1 ring-[#11163F]/15 dark:border-[#93C5FD]'
                  : isDominant
                    ? 'border-[#C9DFFF] dark:border-[#2D3D82]'
                    : 'border-[#DCEBFF] dark:border-[#24326B]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-1">
                  <span className="font-display text-xs font-extrabold text-[#11163F] dark:text-white">
                    {item.formula}
                  </span>
                  <span
                    className={`bc-pollutant-icon inline-flex h-5 w-5 items-center justify-center rounded-full border text-[10px] ${
                      isDominant
                        ? 'border-[#C9DFFF] bg-[#EAF3FF] text-[#11163F] dark:border-[#2D3D82] dark:bg-[#192359] dark:text-[#93C5FD]'
                        : 'border-[#DCEBFF] text-[#68748A] group-hover:text-[#11163F] dark:border-[#24326B] dark:text-[#C9DFFF]/65 dark:group-hover:text-[#93C5FD]'
                    }`}
                  >
                    <Info className="h-3 w-3" />
                  </span>
                </div>

                <div className="mt-3 flex items-baseline gap-1">
                  {isUnavailable ? (
                    <span className="font-mono text-xs font-medium text-[#68748A] dark:text-[#C9DFFF]/50">
                      Unavailable
                    </span>
                  ) : (
                    <>
                      <span
                        className="font-display text-2xl font-extrabold tracking-tight text-[#11163F] dark:text-white"
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {id === 'co' ? item.value!.toFixed(2) : Math.round(item.value!)}
                      </span>
                      <span className="text-[11px] font-medium text-[#68748A] dark:text-[#C9DFFF]/70">
                        {item.unit}
                      </span>
                    </>
                  )}
                </div>

                <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#68748A] dark:text-[#C9DFFF]/75">
                  {info.shortAvg}
                  {isDominant ? ' · dominant signal' : ''}
                </p>
              </div>

              <div className="mt-3 space-y-1.5">
                <div
                  className="h-1.5 w-full overflow-hidden rounded-full bg-[#EAF3FF] dark:bg-[#192359]"
                  aria-hidden="true"
                >
                  {!isUnavailable && barPct > 0 && (
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${meta.barClass}`}
                      style={{ width: `${barPct}%` }}
                    />
                  )}
                </div>
                <p className={`truncate text-[10px] font-medium ${meta.textClass}`}>
                  {meta.statusText}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Contextual Pollutant Deep-Dive Drawer */}
      {selectedItem && selectedInfo && (
        <div
          key={selectedId ?? 'drawer'}
          className="animate-view-enter bc-card-hover rounded-3xl border border-[#DCEBFF] bg-white p-5 text-xs leading-relaxed text-[#68748A] shadow-[0_8px_24px_rgba(17,22,63,0.04)] dark:border-[#24326B] dark:bg-[#11163F]/95 dark:text-[#C9DFFF]/85 sm:p-6"
        >
          <div className="flex flex-col gap-2 border-b border-[#EAF3FF] pb-3.5 dark:border-[#24326B] sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <p className="font-display text-base font-bold text-[#11163F] dark:text-white">
                {selectedItem.formula} — {selectedItem.label}
              </p>
              <InfoTrigger
                topicId={helpTopicId}
                label={`Explain ${selectedItem.formula}`}
                onOpenLearnTopic={onOpenLearnTopic}
              />
              {selectedItem.value !== null && (
                <span className={`font-mono text-xs font-semibold ${selectedMeta.textClass}`}>
                  {selectedId === 'co'
                    ? selectedItem.value.toFixed(2)
                    : selectedItem.value.toFixed(1)}{' '}
                  {selectedItem.unit} (1h modeled) · {selectedMeta.statusText}
                </span>
              )}
            </div>
            <span className="font-mono text-xs text-[#68748A] dark:text-[#C9DFFF]/70">
              {selectedItem.value !== null
                ? `${((selectedItem.value / selectedInfo.cpcbLimit) * 100).toFixed(0)}% of CPCB ${selectedInfo.cpcbPeriod} benchmark (1h value, indicative only)`
                : selectedItem.statusNote}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <p className="font-semibold text-[#11163F] dark:text-white">How it affects you</p>
              <p className="mt-1">{selectedInfo.what}</p>
            </div>
            <div>
              <p className="font-semibold text-[#11163F] dark:text-white">Primary urban sources</p>
              <p className="mt-1">{selectedInfo.sources}</p>
            </div>
            <div>
              <p className="font-semibold text-[#11163F] dark:text-white">Reference guidelines</p>
              <p className="mt-1">{selectedInfo.guideline}</p>
            </div>
          </div>

          {onOpenLearnTopic && (
            <div className="mt-4 border-t border-[#EAF3FF] pt-3 dark:border-[#24326B]">
              <button
                type="button"
                onClick={() => onOpenLearnTopic(selectedId ?? 'pm2_5')}
                className="bc-nav-link group inline-flex items-center gap-1.5 text-xs font-semibold text-[#11163F] hover:text-[#2563EB] dark:text-[#93C5FD] dark:hover:text-white"
              >
                <BookOpen className="h-3.5 w-3.5 transition-transform duration-200 group-hover:scale-110" />
                <span>Read full {selectedItem.formula} guide in Learning Centre</span>
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
