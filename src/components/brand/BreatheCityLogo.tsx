import React from 'react';

interface BreatheCityLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  tone?: 'auto' | 'dark-surface';
  className?: string;
}

const SIZE_MAP = {
  sm: { icon: 24, text: 'text-[17px]' },
  md: { icon: 28, text: 'text-[19px]' },
  lg: { icon: 34, text: 'text-2xl' },
};

/**
 * BreatheCity architectural emblem: minimalist open-arc breathing ring paired
 * with the Manrope Deep Navy wordmark, free of decorative box backgrounds.
 */
export const BreatheCityLogo: React.FC<BreatheCityLogoProps> = ({
  size = 'md',
  showWordmark = true,
  tone = 'auto',
  className = '',
}) => {
  const { icon, text } = SIZE_MAP[size];
  const colorClass =
    tone === 'dark-surface'
      ? 'text-[#EAF3FF]'
      : 'text-[#11163F] dark:text-[#EAF3FF]';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${colorClass} ${className}`}>
      <svg
        width={icon}
        height={icon}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Outer open atmospheric C-arc */}
        <path
          d="M23.2 8.4A11 11 0 1 0 25.4 21.8"
          stroke="currentColor"
          strokeWidth="2.9"
          strokeLinecap="round"
        />
        {/* Subtle inner airflow arc */}
        <path
          d="M19.8 11.9A6.4 6.4 0 0 0 12.2 20.4"
          stroke="#3B82F6"
          strokeOpacity="0.55"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>

      {showWordmark && (
        <span className={`font-display font-extrabold tracking-tight whitespace-nowrap ${text}`}>
          BreatheCity
        </span>
      )}
    </span>
  );
};
