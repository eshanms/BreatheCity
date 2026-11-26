import React from 'react';

interface AtmosphericBackdropProps {
  severityLevel?: 1 | 2 | 3 | 4 | 5 | 6;
}

const SEVERITY_WASHES: Record<
  1 | 2 | 3 | 4 | 5 | 6,
  { light: string; dark: string; accentOrb: string; horizon: string }
> = {
  1: {
    light: 'from-emerald-100/75 via-teal-50/45 to-transparent',
    dark: 'dark:from-emerald-950/45 dark:via-teal-950/20 dark:to-transparent',
    accentOrb: 'bg-emerald-300/25 dark:bg-emerald-600/15',
    horizon: 'text-emerald-600/12 dark:text-emerald-400/12',
  },
  2: {
    light: 'from-teal-100/70 via-sky-50/45 to-transparent',
    dark: 'dark:from-teal-950/45 dark:via-slate-900/25 dark:to-transparent',
    accentOrb: 'bg-teal-300/25 dark:bg-teal-600/15',
    horizon: 'text-teal-600/12 dark:text-teal-400/12',
  },
  3: {
    light: 'from-amber-100/65 via-orange-50/35 to-transparent',
    dark: 'dark:from-amber-950/40 dark:via-slate-900/25 dark:to-transparent',
    accentOrb: 'bg-amber-300/25 dark:bg-amber-600/15',
    horizon: 'text-amber-600/14 dark:text-amber-400/12',
  },
  4: {
    light: 'from-orange-100/70 via-amber-50/35 to-transparent',
    dark: 'dark:from-orange-950/45 dark:via-stone-950/30 dark:to-transparent',
    accentOrb: 'bg-orange-300/25 dark:bg-orange-600/15',
    horizon: 'text-orange-600/14 dark:text-orange-400/14',
  },
  5: {
    light: 'from-rose-100/70 via-orange-50/30 to-transparent',
    dark: 'dark:from-rose-950/45 dark:via-slate-950/30 dark:to-transparent',
    accentOrb: 'bg-rose-300/25 dark:bg-rose-600/15',
    horizon: 'text-rose-600/14 dark:text-rose-400/14',
  },
  6: {
    light: 'from-red-200/65 via-rose-100/30 to-transparent',
    dark: 'dark:from-red-950/50 dark:via-slate-950/35 dark:to-transparent',
    accentOrb: 'bg-red-300/25 dark:bg-red-700/15',
    horizon: 'text-red-700/14 dark:text-red-400/14',
  },
};

export const AtmosphericBackdrop: React.FC<AtmosphericBackdropProps> = ({ severityLevel = 2 }) => {
  const palette = SEVERITY_WASHES[severityLevel] ?? SEVERITY_WASHES[2];

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-0 h-[520px] overflow-hidden"
      aria-hidden="true"
    >
      {/* Primary atmospheric sky wash */}
      <div
        className={`animate-atmosphere-breathe absolute -top-28 inset-x-[-10%] h-[460px] bg-gradient-to-b ${palette.light} ${palette.dark} blur-2xl`}
      />

      {/* Secondary soft ambient diffusion orb */}
      <div
        className={`absolute right-[-6%] top-12 h-80 w-80 rounded-full blur-3xl ${palette.accentOrb}`}
      />

      {/* Layered atmospheric wind-contour elevation curves */}
      <svg
        viewBox="0 0 1440 360"
        fill="none"
        preserveAspectRatio="none"
        className={`absolute inset-x-0 top-6 h-72 w-full ${palette.horizon}`}
      >
        <path
          d="M-60 110 C 220 35, 520 185, 860 100 C 1120 38, 1300 125, 1500 80"
          stroke="currentColor"
          strokeWidth="1.25"
        />
        <path
          d="M-60 185 C 280 240, 580 120, 920 188 C 1180 238, 1340 160, 1500 200"
          stroke="currentColor"
          strokeWidth="1"
        />
        <path
          d="M-60 255 C 320 215, 640 285, 980 235 C 1220 205, 1360 265, 1500 245"
          stroke="currentColor"
          strokeWidth="0.75"
          strokeDasharray="4 6"
        />
      </svg>
    </div>
  );
};
