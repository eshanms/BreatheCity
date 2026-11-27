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
    <div className="bc-badge-enter bc-card-hover flex flex-col gap-3 rounded-2xl border border-[#C9DFFF] bg-white/90 p-4 text-sm text-[#11163F] shadow-[0_6px_22px_rgba(17,22,63,0.04)] dark:border-[#24326B] dark:bg-[#11163F]/90 dark:text-[#EAF3FF] sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-0.5 pr-2">
        <p className="font-display font-semibold text-[#11163F] dark:text-white">
          Don&apos;t just know the air. Know what to do about it.
        </p>
        <p className="text-xs leading-relaxed text-[#68748A] dark:text-[#C9DFFF]/80">
          BreatheCity combines live Copernicus CAMS regional air modeling with deterministic activity guidance. Detect your coordinates or pick any Indian or global city above.
        </p>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {!geoDeclined && (
          <button
            type="button"
            onClick={onDetectGps}
            disabled={detectingGps}
            className="bc-btn-primary inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#11163F] px-4 py-1.5 text-xs font-semibold text-white whitespace-nowrap disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[#11163F] dark:bg-[#EAF3FF] dark:text-[#11163F]"
          >
            <LocateFixed className="h-3.5 w-3.5" />
            <span>{detectingGps ? 'Locating…' : 'Use My Location'}</span>
          </button>
        )}
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss introduction"
          className="bc-tab flex min-h-[38px] min-w-[38px] items-center justify-center rounded-full text-[#68748A] hover:bg-[#EAF3FF] hover:text-[#11163F] focus-visible:outline-2 focus-visible:outline-[#11163F] dark:text-[#C9DFFF]/75 dark:hover:bg-[#192359] dark:hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
