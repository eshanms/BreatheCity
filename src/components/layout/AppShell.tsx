import React from 'react';
import { CalendarClock, CloudSun, Compass, Home, MapPin, MessageSquareText, Moon, Sun } from 'lucide-react';
import type { LocationInfo } from '../../types/airQuality';
import type { ThemeMode } from '../../hooks/useTheme';
import { AtmosphericBackdrop } from '../ui/AtmosphericBackdrop';

export type AppSection = 'home' | 'advisor' | 'planner' | 'forecast' | 'explore';

interface NavItem {
  id: AppSection;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', mobileLabel: 'Home', icon: Home },
  { id: 'advisor', label: 'AI Advisor', mobileLabel: 'Advisor', icon: MessageSquareText },
  { id: 'planner', label: 'Plan My Day', mobileLabel: 'Planner', icon: CalendarClock },
  { id: 'forecast', label: 'Forecast', mobileLabel: 'Forecast', icon: CloudSun },
  { id: 'explore', label: 'Explore', mobileLabel: 'Explore', icon: Compass },
];

interface AppShellProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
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
  location,
  onOpenLocationModal,
  theme,
  onToggleTheme,
  severityLevel = 2,
  children,
}) => {
  return (
    <div className="relative flex min-h-screen flex-col bg-[#F4F7F8] text-slate-900 dark:bg-[#060A11] dark:text-slate-100">
      <AtmosphericBackdrop severityLevel={severityLevel} />

      {/* Desktop & Tablet Top Bar — Strictly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-slate-200/75 bg-white/80 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#060A11]/80">
        <div className="mx-auto flex h-13 max-w-6xl items-center justify-between gap-4 px-4 sm:h-16 sm:gap-8 sm:px-6">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => onSelectSection('home')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-600 dark:text-slate-50"
          >
            BreatheCity
          </button>

          {/* Zone 2: 5 single-line text nav links (Desktop/Tablet) */}
          <nav className="hidden md:flex items-center gap-6" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSection(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-600 ${
                    isActive
                      ? 'text-teal-700 dark:text-teal-300'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-teal-600 dark:bg-teal-400"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action (Location Switcher) */}
          <button
            type="button"
            onClick={onOpenLocationModal}
            aria-label={`Change location, currently ${location.name}`}
            className="flex min-h-[40px] max-w-[190px] items-center gap-2 rounded-xl border border-slate-200/90 bg-white/80 px-3.5 py-2 text-sm font-medium text-slate-800 whitespace-nowrap shrink-0 transition-colors duration-150 hover:border-teal-500/50 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:border-slate-700/80 dark:bg-slate-900/80 dark:text-slate-100 dark:hover:border-teal-400/50 dark:hover:bg-slate-800 sm:max-w-[230px]"
          >
            <MapPin className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
            <span className="truncate">{location.name}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-24 sm:px-6 sm:pt-8 md:pb-12">
        <div key={activeSection} className="animate-view-enter">
          {children}
        </div>
      </main>

      {/* Quiet Editorial Footer (Desktop & below content) */}
      <footer className="hidden border-t border-slate-200 bg-white/60 py-6 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400 md:block">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-6">
          <p>
            BreatheCity · Don&apos;t just know the air. Know what to do about it.
          </p>
          <div className="flex items-center gap-6">
            <span>Atmospheric data: Open-Meteo / Copernicus CAMS</span>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} appearance`}
              className="inline-flex items-center gap-1.5 font-medium text-slate-700 transition-colors hover:text-teal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:text-slate-300 dark:hover:text-teal-300"
            >
              {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
              <span>{theme === 'light' ? 'Dark mode' : 'Light mode'}</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar (< md) — thumb-zone friendly, 52px + 56px = ~108px (<15% viewport height) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pb-safe backdrop-blur-md dark:border-slate-800 dark:bg-[#070B12]/95 md:hidden"
        aria-label="Mobile navigation"
      >
        <div className="grid h-14 grid-cols-5 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-1 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-teal-600 ${
                  isActive
                    ? 'text-teal-700 dark:text-teal-300'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[10px] font-medium tracking-tight whitespace-nowrap">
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
