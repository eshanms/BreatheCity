import React from 'react';
import {
  BookOpen,
  CalendarClock,
  CloudSun,
  Compass,
  Home,
  MapPin,
  MessageSquareText,
} from 'lucide-react';
import type { LocationInfo } from '../../types/airQuality';
import type { ThemeMode } from '../../hooks/useTheme';
import { AtmosphericBackdrop } from '../ui/AtmosphericBackdrop';
import { BreatheCityLogo } from '../brand/BreatheCityLogo';
import { StickyRevealFooter, type FooterNavSection } from './StickyRevealFooter';

export type AppSection = 'home' | 'advisor' | 'planner' | 'forecast' | 'explore' | 'learn';

interface NavItem {
  id: AppSection;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', mobileLabel: 'Home', icon: Home },
  { id: 'explore', label: 'Explore', mobileLabel: 'Explore', icon: Compass },
  { id: 'advisor', label: 'AI Advisor', mobileLabel: 'Advisor', icon: MessageSquareText },
  { id: 'planner', label: 'Plan My Day', mobileLabel: 'Planner', icon: CalendarClock },
  { id: 'forecast', label: 'Forecast', mobileLabel: 'Forecast', icon: CloudSun },
  { id: 'learn', label: 'Learn & Discover', mobileLabel: 'Learn', icon: BookOpen },
];

interface AppShellProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  onOpenLanding: () => void;
  location: LocationInfo;
  onOpenLocationModal: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  severityLevel?: 1 | 2 | 3 | 4 | 5 | 6;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  activeSection,
  onSelectSection,
  onOpenLanding,
  location,
  onOpenLocationModal,
  theme,
  onToggleTheme,
  severityLevel = 2,
  children,
}) => {
  const handleFooterNav = (target: FooterNavSection) => {
    if (target === 'landing') {
      onOpenLanding();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    onSelectSection(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="relative flex min-h-screen flex-col text-[#11163F] dark:text-[#EAF3FF]">
      {/* Raised Atmospheric Icy-Blue Surface covering StickyRevealFooter */}
      <div className="relative z-10 flex flex-1 flex-col bg-gradient-to-br from-[#EAF3FF] via-[#DCEBFF] to-[#C9DFFF] shadow-[0_24px_60px_rgba(17,22,63,0.18)] dark:from-[#0B122A] dark:via-[#11163F] dark:to-[#0D1633]">
        <AtmosphericBackdrop severityLevel={severityLevel} />

        {/* Clean 3-Zone Top Bar */}
        <header className="sticky top-0 z-30 border-b border-[#C9DFFF]/80 bg-[#EAF3FF]/85 backdrop-blur-md dark:border-[#24326B] dark:bg-[#0B122A]/85">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:gap-6 sm:px-6">
            {/* Zone 1: BreatheCity Brand Lockup */}
            <button
              type="button"
              onClick={onOpenLanding}
              title="Return to BreatheCity overview"
              className="rounded-xl py-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#11163F] dark:focus-visible:outline-[#C9DFFF]"
            >
              <BreatheCityLogo size="sm" tone="auto" />
            </button>

            {/* Zone 2: Single-line navigation matching visual hierarchy */}
            <nav className="hidden items-center gap-2 md:flex lg:gap-3" aria-label="Primary navigation">
              {NAV_ITEMS.map((item) => {
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectSection(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`bc-nav-link relative rounded-full px-3.5 py-2 text-[13.5px] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#11163F] dark:focus-visible:outline-[#C9DFFF] ${
                      isActive
                        ? 'bg-white/85 font-semibold text-[#11163F] shadow-[0_2px_10px_rgba(17,22,63,0.05)] dark:bg-[#192359] dark:text-white'
                        : 'font-medium text-[#68748A] hover:bg-white/55 hover:text-[#11163F] dark:text-[#C9DFFF]/75 dark:hover:bg-[#192359]/55 dark:hover:text-white'
                    }`}
                  >
                    <span>{item.label}</span>
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-x-4 bottom-1 h-[2px] origin-center rounded-full bg-[#2563EB] transition-transform duration-200 dark:bg-[#93C5FD] ${
                        isActive ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0'
                      }`}
                    />
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: City Location Switcher Action */}
            <button
              type="button"
              onClick={onOpenLocationModal}
              aria-label={`Change location, currently ${location.name}`}
              className="bc-btn-secondary group flex min-h-[38px] max-w-[190px] items-center gap-2 rounded-full border border-[#C9DFFF] bg-white/95 px-3.5 py-1.5 text-xs font-semibold text-[#11163F] whitespace-nowrap shrink-0 shadow-[0_2px_10px_rgba(17,22,63,0.06)] hover:border-[#93C5FD] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#11163F] dark:border-[#2B3B7C] dark:bg-[#161F54] dark:text-[#EAF3FF] dark:hover:border-[#60A5FA]/60 sm:max-w-[230px]"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#2563EB] transition-transform duration-200 group-hover:-translate-y-0.5 dark:text-[#93C5FD]" />
              <span className="truncate">{location.name}</span>
            </button>
          </div>
        </header>

        {/* Main Workspace Container */}
        <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-24 sm:px-6 sm:pt-8 md:pb-16">
          <div key={activeSection} className="animate-view-enter">
            {children}
          </div>
        </main>
      </div>

      {/* Sticky Under-Page Reveal Footer */}
      <StickyRevealFooter
        onSelectSection={handleFooterNav}
        theme={theme}
        onToggleTheme={onToggleTheme}
      />

      {/* Mobile Bottom Tab Bar (< md) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[#C9DFFF] bg-white/95 pb-safe backdrop-blur-md dark:border-[#24326B] dark:bg-[#0B122A]/95 md:hidden"
        aria-label="Mobile navigation"
      >
        <div className="grid h-14 grid-cols-6 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`bc-nav-link flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-0.5 focus-visible:outline-2 focus-visible:outline-[#11163F] ${
                  isActive
                    ? 'font-semibold text-[#11163F] dark:text-white'
                    : 'text-[#68748A] hover:text-[#11163F] dark:text-[#C9DFFF]/65 dark:hover:text-white'
                }`}
              >
                <Icon className={`h-4 w-4 transition-transform duration-200 ${isActive ? 'scale-110 text-[#2563EB] dark:text-[#93C5FD]' : ''}`} />
                <span className="text-[10px] tracking-tight whitespace-nowrap">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
