import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { PollutantId, PollutantReading } from '../../types/airQuality';
import { computeCpcbSubIndex } from '../../services/air-quality/aqiCalculator';

interface PollutantGridProps {
  pollutants: Record<PollutantId, PollutantReading>;
  dominantPollutant: PollutantId | null;
}

const ORDERED_POLLUTANTS: PollutantId[] = ['pm2_5', 'pm10', 'no2', 'o3', 'co', 'so2', 'nh3'];

const POLLUTANT_EXPLAINER: Record<
  PollutantId,
  { what: string; sources: string; guideline: string; cpcbLimit: number }
> = {
  pm2_5: {
    what: 'Fine inhalable particles under 2.5 µm that penetrate deep into alveoli and enter the bloodstream.',
    sources: 'Vehicle exhaust, biomass & crop burning, power plants, secondary urban haze.',
    guideline: 'CPCB 24h Satisfactory limit: 60 µg/m³ · WHO 24h guide: 15 µg/m³.',
    cpcbLimit: 60,
  },
  pm10: {
    what: 'Coarse inhalable dust and aerosols under 10 µm that irritate upper airways and eyes.',
    sources: 'Road dust resuspension, construction activity, windblown soil, industrial exhaust.',
    guideline: 'CPCB 24h Satisfactory limit: 100 µg/m³ · WHO 24h guide: 45 µg/m³.',
    cpcbLimit: 100,
  },
  no2: {
    what: 'Nitrogen dioxide gas that inflames airway linings and increases respiratory susceptibility.',
    sources: 'Motorized traffic emissions, diesel engines, urban combustion corridors.',
    guideline: 'CPCB 24h Satisfactory limit: 80 µg/m³ · WHO 24h guide: 25 µg/m³.',
    cpcbLimit: 80,
  },
  o3: {
    what: 'Ground-level ozone formed photochemically in sunlight rather than emitted directly.',
    sources: 'Afternoon chemical reactions between traffic NOx and volatile organic compounds.',
    guideline: 'CPCB 8h Satisfactory limit: 100 µg/m³ · WHO 8h peak: 100 µg/m³.',
    cpcbLimit: 100,
  },
  co: {
    what: 'Carbon monoxide gas that lowers oxygen delivery in the bloodstream at elevated levels.',
    sources: 'Incomplete fuel combustion in congested traffic and indoor heating.',
    guideline: 'CPCB 8h Satisfactory limit: 2.0 mg/m³ · WHO 24h guide: 4.0 mg/m³.',
    cpcbLimit: 2.0,
  },
  so2: {
    what: 'Sulfur dioxide gas that can trigger airway constriction, especially in people with asthma.',
    sources: 'Coal and industrial boilers, refineries, and heavy diesel combustion.',
    guideline: 'CPCB 24h Satisfactory limit: 80 µg/m³ · WHO 24h guide: 40 µg/m³.',
    cpcbLimit: 80,
  },
  nh3: {
    what: 'Ammonia gas that reacts with acidic emissions to form secondary fine particulate haze.',
    sources: 'Agricultural fertilizers, livestock, waste treatment, and industrial processes.',
    guideline: 'CPCB 24h Satisfactory limit: 400 µg/m³.',
    cpcbLimit: 400,
  },
};

function getSubIndexMeta(subIndex: number | null): {
  barClass: string;
  statusText: string;
  textClass: string;
} {
  if (subIndex === null) {
    return {
      barClass: 'bg-slate-300 dark:bg-slate-700',
      statusText: 'Unavailable',
      textClass: 'text-slate-400 dark:text-slate-500',
    };
  }
  if (subIndex <= 50) {
    return {
      barClass: 'bg-emerald-500',
      statusText: 'Good',
      textClass: 'text-emerald-700 dark:text-emerald-300',
    };
  }
  if (subIndex <= 100) {
    return {
      barClass: 'bg-teal-500',
      statusText: 'Satisfactory',
      textClass: 'text-teal-700 dark:text-teal-300',
    };
  }
  if (subIndex <= 200) {
    return {
      barClass: 'bg-amber-500',
      statusText: 'Moderate',
      textClass: 'text-amber-700 dark:text-amber-300',
    };
  }
  if (subIndex <= 300) {
    return {
      barClass: 'bg-orange-500',
      statusText: 'Poor',
      textClass: 'text-orange-700 dark:text-orange-300',
    };
  }
  if (subIndex <= 400) {
    return {
      barClass: 'bg-rose-500',
      statusText: 'Very Poor',
      textClass: 'text-rose-700 dark:text-rose-300',
    };
  }
  return {
    barClass: 'bg-red-700',
    statusText: 'Severe',
    textClass: 'text-red-700 dark:text-red-300',
  };
}

export const PollutantGrid: React.FC<PollutantGridProps> = ({ pollutants, dominantPollutant }) => {
  const [selectedId, setSelectedId] = useState<PollutantId | null>(dominantPollutant ?? 'pm2_5');

  const selectedItem = selectedId ? pollutants[selectedId] : null;
  const selectedInfo = selectedId ? POLLUTANT_EXPLAINER[selectedId] : null;
  const selectedSubIndex = selectedId && selectedItem ? computeCpcbSubIndex(selectedId, selectedItem.value) : null;
  const selectedMeta = getSubIndexMeta(selectedSubIndex);

  return (
    <section aria-labelledby="pollutants-heading" className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2
            id="pollutants-heading"
            className="font-display text-xl font-bold text-slate-900 dark:text-slate-100"
          >
            Major Air Pollutants
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Hourly modeled concentrations · Select any pollutant to compare against CPCB &amp; WHO guidelines
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {ORDERED_POLLUTANTS.map((id) => {
          const item = pollutants[id];
          const isDominant = dominantPollutant === id && item.value !== null;
          const isUnavailable = item.value === null;
          const isSelected = selectedId === id;

          const subIndex = computeCpcbSubIndex(id, item.value);
          const meta = getSubIndexMeta(subIndex);
          const barPct = subIndex !== null ? Math.min(100, Math.max(6, (subIndex / 350) * 100)) : 0;

          return (
            <button
              key={id}
              type="button"
              onClick={() => setSelectedId((prev) => (prev === id ? null : id))}
              aria-expanded={isSelected}
              className={`group flex flex-col justify-between rounded-2xl border p-4 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-teal-600 ${
                isSelected
                  ? 'border-teal-600 bg-white shadow-sm dark:border-teal-400 dark:bg-slate-900'
                  : isDominant
                    ? 'border-teal-500/45 bg-white/90 hover:border-teal-600 dark:border-teal-400/40 dark:bg-slate-900/90'
                    : 'border-slate-200/85 bg-white/75 hover:border-slate-300 hover:bg-white dark:border-slate-800/85 dark:bg-slate-900/70 dark:hover:border-slate-700'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {item.formula}
                  </span>
                  {isDominant ? (
                    <span className="text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                      Primary
                    </span>
                  ) : isSelected ? (
                    <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 text-slate-400 opacity-0 transition-opacity group-hover:opacity-100" />
                  )}
                </div>

                <div className="mt-3 flex items-baseline gap-1">
                  {isUnavailable ? (
                    <span className="font-mono text-sm font-medium text-slate-400 dark:text-slate-500">
                      Unavailable
                    </span>
                  ) : (
                    <>
                      <span className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-50">
                        {id === 'co' ? item.value!.toFixed(2) : item.value!.toFixed(1)}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {item.unit}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="mt-3 space-y-1.5">
                <div
                  className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                  aria-hidden="true"
                >
                  {!isUnavailable && (
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${meta.barClass}`}
                      style={{ width: `${barPct}%` }}
                    />
                  )}
                </div>
                <div className="flex items-center justify-between gap-1">
                  <p
                    className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400"
                    title={item.label}
                  >
                    {item.label}
                  </p>
                  {!isUnavailable && (
                    <span className={`shrink-0 text-[10px] font-semibold ${meta.textClass}`}>
                      {meta.statusText}
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Contextual Pollutant Deep-Dive Panel */}
      {selectedItem && selectedInfo && (
        <div className="rounded-3xl border border-slate-200/85 bg-white/85 p-5 text-xs leading-relaxed text-slate-600 backdrop-blur-sm dark:border-slate-800/85 dark:bg-slate-900/80 dark:text-slate-300 sm:p-6">
          <div className="flex flex-col gap-2 border-b border-slate-200/75 pb-3.5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <p className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                {selectedItem.formula} — {selectedItem.label}
              </p>
              {selectedItem.value !== null && (
                <span className={`font-mono text-xs font-semibold ${selectedMeta.textClass}`}>
                  {selectedId === 'co'
                    ? selectedItem.value.toFixed(2)
                    : selectedItem.value.toFixed(1)}{' '}
                  {selectedItem.unit} · {selectedMeta.statusText}
                </span>
              )}
            </div>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
              {selectedItem.value !== null
                ? `${((selectedItem.value / selectedInfo.cpcbLimit) * 100).toFixed(0)}% of CPCB 24h/8h Satisfactory threshold`
                : selectedItem.statusNote}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <p className="font-semibold text-slate-800 dark:text-slate-200">How it affects you</p>
              <p className="mt-1">{selectedInfo.what}</p>
            </div>
            <div>
              <p className="font-semibold text-slate-800 dark:text-slate-200">Primary urban sources</p>
              <p className="mt-1">{selectedInfo.sources}</p>
            </div>
            <div>
              <p className="font-semibold text-slate-800 dark:text-slate-200">Reference guidelines</p>
              <p className="mt-1">{selectedInfo.guideline}</p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
