import React from 'react';

interface AirflowLoaderProps {
  label?: string;
}

/**
 * Custom atmospheric airflow & particle loading visualization
 * plus structural skeleton blocks. Preserved smoothly in the icy-blue/navy design system.
 */
export const AirflowLoader: React.FC<AirflowLoaderProps> = ({
  label = 'Sampling regional atmospheric conditions…',
}) => {
  return (
    <div className="space-y-6" role="status" aria-live="polite" aria-label={label}>
      <div className="relative overflow-hidden rounded-3xl border border-[#C9DFFF] bg-white p-6 shadow-[0_10px_30px_rgba(17,22,63,0.05)] dark:border-[#24326B] dark:bg-[#11163F]/90 sm:p-8">
        {/* Subtle flowing airflow streamlines */}
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full text-[#3B82F6]/20 dark:text-[#C9DFFF]/18"
          viewBox="0 0 800 220"
          fill="none"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            className="animate-airflow"
            d="M-40 60 C 160 20, 320 110, 520 65 C 640 38, 740 80, 860 55"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            className="animate-airflow"
            style={{ animationDelay: '0.9s' }}
            d="M-60 115 C 140 155, 340 80, 540 120 C 660 144, 760 100, 860 125"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          <path
            className="animate-airflow"
            style={{ animationDelay: '1.8s' }}
            d="M-20 170 C 180 140, 380 190, 580 155 C 690 136, 770 165, 860 150"
            stroke="currentColor"
            strokeWidth="1"
            strokeLinecap="round"
          />
          <circle className="animate-particle" cx="180" cy="72" r="2.5" fill="currentColor" />
          <circle className="animate-particle" style={{ animationDelay: '1.1s' }} cx="420" cy="112" r="3" fill="currentColor" />
          <circle className="animate-particle" style={{ animationDelay: '2.1s' }} cx="630" cy="68" r="2" fill="currentColor" />
        </svg>

        <div className="relative z-10 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-3">
            <p className="text-sm font-medium text-[#11163F] dark:text-[#C9DFFF]">{label}</p>
            <div className="relative h-9 w-56 overflow-hidden rounded-xl bg-[#EAF3FF] dark:bg-[#192359]">
              <div className="animate-shimmer absolute inset-0 bg-gradient-to-r from-transparent via-white/80 to-transparent dark:via-[#C9DFFF]/15" />
            </div>
            <div className="relative h-4 w-72 max-w-full overflow-hidden rounded-lg bg-[#EAF3FF] dark:bg-[#192359]">
              <div className="animate-shimmer absolute inset-0 bg-gradient-to-r from-transparent via-white/80 to-transparent dark:via-[#C9DFFF]/15" />
            </div>
          </div>

          <div className="flex items-center gap-5">
            <div className="relative h-28 w-28 overflow-hidden rounded-full bg-[#EAF3FF] dark:bg-[#192359]">
              <div className="animate-shimmer absolute inset-0 bg-gradient-to-r from-transparent via-white/80 to-transparent dark:via-[#C9DFFF]/15" />
            </div>
            <div className="space-y-2.5">
              <div className="relative h-5 w-24 overflow-hidden rounded-lg bg-[#EAF3FF] dark:bg-[#192359]" />
              <div className="relative h-4 w-32 overflow-hidden rounded-lg bg-[#EAF3FF] dark:bg-[#192359]" />
            </div>
          </div>
        </div>
      </div>

      {/* Pollutant skeleton grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="relative h-28 overflow-hidden rounded-2xl border border-[#DCEBFF] bg-white p-4 shadow-[0_6px_20px_rgba(17,22,63,0.03)] dark:border-[#24326B] dark:bg-[#11163F]/85"
          >
            <div className="h-3 w-12 rounded bg-[#EAF3FF] dark:bg-[#192359]" />
            <div className="mt-4 h-6 w-16 rounded bg-[#EAF3FF] dark:bg-[#192359]" />
            <div className="animate-shimmer absolute inset-0 bg-gradient-to-r from-transparent via-white/60 to-transparent dark:via-[#C9DFFF]/15" />
          </div>
        ))}
      </div>
    </div>
  );
};
