import React from 'react';
import { Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '../../hooks/useTheme';
import { BreatheCityLogo } from '../brand/BreatheCityLogo';

export type FooterNavSection =
  | 'landing'
  | 'home'
  | 'advisor'
  | 'planner'
  | 'forecast'
  | 'explore'
  | 'learn';

interface StickyRevealFooterProps {
  onSelectSection: (section: FooterNavSection) => void;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  showThemeToggle?: boolean;
}

const FOOTER_LINKS: Array<{ id: FooterNavSection; label: string }> = [
  { id: 'home', label: 'Home Overview' },
  { id: 'explore', label: 'Explore Earth' },
  { id: 'advisor', label: 'AI Advisor' },
  { id: 'planner', label: 'Plan My Day' },
  { id: 'forecast', label: 'Forecast' },
  { id: 'learn', label: 'Learn & Discover' },
];

/**
 * Sticky under-page reveal footer in Deep Navy (#11163F) with Ice Blue (#EAF3FF) typography.
 */
export const StickyRevealFooter: React.FC<StickyRevealFooterProps> = ({
  onSelectSection,
  theme = 'light',
  onToggleTheme,
  showThemeToggle = true,
}) => {
  return (
    <footer
      aria-label="Site footer"
      className="relative z-0 border-t border-[#24326B] bg-[#11163F] text-[#DCEBFF] md:sticky md:bottom-0"
    >
      <div className="mx-auto max-w-6xl px-4 py-10 pb-24 sm:px-6 md:py-12 md:pb-12">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12 md:items-start">
          {/* Brand & Mission */}
          <div className="space-y-3 md:col-span-5">
            <button
              type="button"
              onClick={() => onSelectSection('landing')}
              className="rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C9DFFF]"
            >
              <BreatheCityLogo size="md" tone="dark-surface" />
            </button>
            <p className="font-display text-sm font-semibold text-white">
              Don&apos;t just know the air. Know what to do about it.
            </p>
            <p className="max-w-sm text-xs leading-relaxed text-[#C9DFFF]/75">
              India-first, global-ready atmospheric intelligence pairing regional Copernicus CAMS
              modeling with transparent AQI standards and deterministic daily decision rules.
            </p>
          </div>

          {/* Navigation Links */}
          <div className="md:col-span-4">
            <p className="text-[11px] font-semibold tracking-wider text-[#C9DFFF] uppercase">
              Platform
            </p>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              {FOOTER_LINKS.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onSelectSection(item.id)}
                    className="py-1 text-left text-[#DCEBFF]/80 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-[#C9DFFF]"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Provenance & Appearance */}
          <div className="space-y-3 md:col-span-3">
            <p className="text-[11px] font-semibold tracking-wider text-[#C9DFFF] uppercase">
              Data &amp; Transparency
            </p>
            <p className="text-xs leading-relaxed text-[#C9DFFF]/75">
              Live environmental &amp; weather feeds: Open-Meteo / Copernicus CAMS (modeled grid).
              AQI standards: Indian CPCB NAQI, US EPA AQI &amp; European EAQI.
            </p>
            {showThemeToggle && onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} appearance`}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[#2D3C7A] bg-[#182055] px-4 py-1.5 text-xs font-medium text-[#EAF3FF] transition-colors hover:border-[#C9DFFF]/60 hover:bg-[#222D70] focus-visible:outline-2 focus-visible:outline-[#C9DFFF]"
              >
                {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
                <span>{theme === 'light' ? 'Dark Atmosphere' : 'Icy Daylight'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#24326B] pt-5 text-[11px] text-[#C9DFFF]/60">
          <span>BreatheCity · Urban Air-Quality Intelligence</span>
          <span>Educational &amp; informational guidance — not a substitute for clinical medical advice.</span>
        </div>
      </div>
    </footer>
  );
};
