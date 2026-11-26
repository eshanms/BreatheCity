import React, { useState } from 'react';
import { LocateFixed, X } from 'lucide-react';

const ONBOARDING_DISMISSED_KEY = 'breathecity_onboarding_dismissed_v1';

interface OnboardingBannerProps {
  onDetectGps: () => void;
  detectingGps: boolean;
  geoDeclined: boolean;
}

export const OnboardingBanner: React.FC<OnboardingBannerProps> = ({
  onDetectGps,
  detectingGps,
  geoDeclined,
}) => {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(ONBOARDING_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });

  if (dismissed) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(ONBOARDING_DISMISSED_KEY, '1');
    } catch {
      // Ignore
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-teal-200/80 bg-teal-50/60 p-4 text-sm text-slate-800 dark:border-teal-900/60 dark:bg-teal-950/25 dark:text-slate-200 sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-0.5 pr-2">
        <p className="font-medium text-slate-900 dark:text-slate-100">
          Don&apos;t just know the air. Know what to do about it.
        </p>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          BreatheCity combines live Copernicus CAMS regional air modeling with deterministic activity guidance. Detect your coordinates or pick any Indian or global city above.
        </p>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {!geoDeclined && (
          <button
            type="button"
            onClick={onDetectGps}
            disabled={detectingGps}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-teal-800 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-teal-600 dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            <LocateFixed className="h-3.5 w-3.5" />
            <span>{detectingGps ? 'Locating…' : 'Use My Location'}</span>
          </button>
        )}
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss introduction"
          className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-teal-100/70 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-600 dark:text-slate-400 dark:hover:bg-teal-900/40 dark:hover:text-slate-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
