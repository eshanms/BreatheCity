import React from 'react';

interface AtmosphericBackdropProps {
  severityLevel?: 1 | 2 | 3 | 4 | 5 | 6;
}

const SEVERITY_ACCENTS: Record<
  1 | 2 | 3 | 4 | 5 | 6,
  { orb: string; horizon: string }
> = {
  1: {
    orb: 'bg-sky-300/30 dark:bg-sky-500/15',
    horizon: 'text-[#68748A]/10 dark:text-[#C9DFFF]/10',
  },
  2: {
    orb: 'bg-[#C9DFFF]/60 dark:bg-[#3B82F6]/15',
    horizon: 'text-[#68748A]/10 dark:text-[#C9DFFF]/10',
  },
  3: {
    orb: 'bg-amber-200/25 dark:bg-amber-500/12',
    horizon: 'text-amber-700/10 dark:text-amber-300/10',
  },
  4: {
    orb: 'bg-orange-200/25 dark:bg-orange-500/12',
    horizon: 'text-orange-700/10 dark:text-orange-300/10',
  },
  5: {
    orb: 'bg-rose-200/25 dark:bg-rose-500/12',
    horizon: 'text-rose-700/10 dark:text-rose-300/10',
  },
  6: {
    orb: 'bg-red-200/30 dark:bg-red-600/15',
    horizon: 'text-red-700/10 dark:text-red-300/10',
  },
};

export const AtmosphericBackdrop: React.FC<AtmosphericBackdropProps> = ({ severityLevel = 2 }) => {
  const accent = SEVERITY_ACCENTS[severityLevel] ?? SEVERITY_ACCENTS[2];

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-0 h-[560px] overflow-hidden"
      aria-hidden="true"
    >
      {/* Subtle luminous icy-blue top radial diffusion */}
      <div
        className="animate-atmosphere-breathe absolute -top-36 left-1/2 h-[440px] w-[110%] -translate-x-1/2 rounded-full bg-gradient-to-b from-white/70 via-[#EAF3FF]/45 to-transparent blur-3xl dark:from-[#1A245C]/40 dark:via-[#11163F]/20"
      />

      {/* Ambient atmospheric corner orb */}
      <div
        className={`absolute right-[-6%] top-12 h-80 w-80 rounded-full blur-3xl ${accent.orb}`}
      />

      {/* Subtle barometric wind-contour curves */}
      <svg
        viewBox="0 0 1440 360"
        fill="none"
        preserveAspectRatio="none"
        className={`absolute inset-x-0 top-10 h-72 w-full ${accent.horizon}`}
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
