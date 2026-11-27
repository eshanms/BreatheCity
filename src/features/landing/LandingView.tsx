import React, { Suspense, lazy } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowRight,
  BookOpen,
  CalendarClock,
  Globe2,
  MapPin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { AqiStandard, LocationInfo } from '../../types/airQuality';
import type { ThemeMode } from '../../hooks/useTheme';
import { BreatheCityLogo } from '../../components/brand/BreatheCityLogo';
import { ScrambleText } from '../../components/ui/ScrambleText';
import { RevealSection } from '../../components/ui/RevealSection';
import { StickyRevealFooter, type FooterNavSection } from '../../components/layout/StickyRevealFooter';

const LandingEarthCanvas = lazy(() =>
  import('../../components/earth/LandingEarthCanvas').then((m) => ({
    default: m.LandingEarthCanvas,
  }))
);

interface LandingViewProps {
  currentLocation: LocationInfo;
  currentAqiValue: number | null;
  currentAqiCategory: string | null;
  currentAqiStandard?: AqiStandard;
  onExploreWorkspace: () => void;
  onSelectSection: (section: FooterNavSection) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

const CAPABILITY_PILLARS = [
  {
    icon: ShieldCheck,
    title: 'Deterministic Health Decisions',
    description:
      'Transparent GO, CAUTION, MODIFY, and POSTPONE guidance tailored to your activity intensity and personal sensitivity profile.',
    actionLabel: 'Open Live Dashboard',
    target: 'home' as FooterNavSection,
  },
  {
    icon: Globe2,
    title: 'Interactive 3D Atmospheric Globe',
    description:
      'Inspect live AQI across Indian cities and global benchmarks on an interactive 3D Earth with explicit modeled-grid provenance.',
    actionLabel: 'Open Explore',
    target: 'explore' as FooterNavSection,
  },
  {
    icon: BookOpen,
    title: 'Air Quality Learning Centre',
    description:
      'Understand PM2.5, NO2, ozone, pollution sources, vulnerable health groups, and personal vs. systemic actions.',
    actionLabel: 'Open Learning Centre',
    target: 'learn' as FooterNavSection,
  },
  {
    icon: CalendarClock,
    title: 'Forecast Windows & Grounded AI',
    description:
      'Find cleaner 48-hour windows for runs and commutes, paired with a grounded Gemini AI environmental advisor.',
    actionLabel: 'Plan My Day',
    target: 'planner' as FooterNavSection,
  },
];

export const LandingView: React.FC<LandingViewProps> = ({
  currentLocation,
  currentAqiValue,
  currentAqiCategory,
  currentAqiStandard,
  onExploreWorkspace,
  onSelectSection,
  theme,
  onToggleTheme,
}) => {
  const scrollToOverview = () => {
    const el = document.getElementById('landing-capabilities');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen text-[#11163F] dark:text-[#EAF3FF]">
      {/* Raised Atmospheric Icy-Blue Content Layer */}
      <div className="relative z-10 bg-gradient-to-br from-[#EAF3FF] via-[#DCEBFF] to-[#C9DFFF] shadow-[0_24px_60px_rgba(17,22,63,0.18)] dark:from-[#0B122A] dark:via-[#11163F] dark:to-[#0D1633]">
        {/* Minimal 3-Zone Header */}
        <header className="sticky top-0 z-30 bg-[#EAF3FF]/80 backdrop-blur-md dark:bg-[#0B122A]/85">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
            <BreatheCityLogo size="sm" tone="auto" />

            <nav className="hidden items-center gap-2 md:flex" aria-label="Landing navigation">
              <button
                type="button"
                onClick={onExploreWorkspace}
                className="bc-nav-link rounded-full px-3.5 py-1.5 text-sm font-semibold text-[#11163F] hover:bg-white/65 hover:text-[#2563EB] focus-visible:outline-2 focus-visible:outline-[#11163F] dark:text-white dark:hover:bg-[#192359]/60 dark:hover:text-[#93C5FD]"
              >
                Home
              </button>
              <button
                type="button"
                onClick={() => onSelectSection('explore')}
                className="bc-nav-link rounded-full px-3.5 py-1.5 text-sm font-medium text-[#68748A] hover:bg-white/65 hover:text-[#11163F] focus-visible:outline-2 focus-visible:outline-[#11163F] dark:text-[#C9DFFF]/75 dark:hover:bg-[#192359]/60 dark:hover:text-white"
              >
                Explore
              </button>
              <button
                type="button"
                onClick={() => onSelectSection('advisor')}
                className="bc-nav-link rounded-full px-3.5 py-1.5 text-sm font-medium text-[#68748A] hover:bg-white/65 hover:text-[#11163F] focus-visible:outline-2 focus-visible:outline-[#11163F] dark:text-[#C9DFFF]/75 dark:hover:bg-[#192359]/60 dark:hover:text-white"
              >
                Advisor
              </button>
              <button
                type="button"
                onClick={() => onSelectSection('learn')}
                className="bc-nav-link rounded-full px-3.5 py-1.5 text-sm font-medium text-[#68748A] hover:bg-white/65 hover:text-[#11163F] focus-visible:outline-2 focus-visible:outline-[#11163F] dark:text-[#C9DFFF]/75 dark:hover:bg-[#192359]/60 dark:hover:text-white"
              >
                Learn
              </button>
            </nav>

            <button
              type="button"
              onClick={onExploreWorkspace}
              className="bc-btn-secondary inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[#C9DFFF] bg-white px-5 py-1.5 text-xs font-semibold text-[#11163F] whitespace-nowrap shrink-0 shadow-[0_4px_14px_rgba(17,22,63,0.06)] hover:border-[#93C5FD] hover:bg-[#EAF3FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#11163F] dark:border-[#24326B] dark:bg-[#192359] dark:text-white sm:text-sm"
            >
              <span>Launch App</span>
            </button>
          </div>
        </header>

        {/* Full-Viewport Asymmetric Atmospheric Hero */}
        <section
          aria-label="BreatheCity Atmospheric Showcase"
          className="relative overflow-hidden border-b border-[#C9DFFF]/70 dark:border-[#24326B]"
        >
          {/* Soft atmospheric light diffusion */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-32 right-[12%] h-[460px] w-[460px] rounded-full bg-white/55 blur-3xl dark:bg-[#2563EB]/15"
          />

          <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-6xl flex-col justify-between px-4 pt-6 pb-8 sm:px-6 lg:pt-10">
            <div className="grid flex-1 grid-cols-1 items-center gap-8 lg:grid-cols-12">
              {/* Left Column: Editorial Headline + Exact Tagline + 2 CTAs */}
              <div className="relative z-10 space-y-6 lg:col-span-6">
                <p className="font-display text-[11px] font-semibold tracking-[0.16em] text-[#68748A] uppercase dark:text-[#C9DFFF]/75">
                  Environmental intelligence for everyday life
                </p>

                <h1 className="font-display text-[2.65rem] leading-[1.02] font-extrabold tracking-tight text-[#11163F] dark:text-white sm:text-5xl lg:text-[3.7rem]">
                  <ScrambleText text="Understand your air." durationMs={640} />
                  <span className="block">
                    <ScrambleText text="Discover a healthier way to live." durationMs={760} delayMs={110} />
                  </span>
                </h1>

                <p className="font-display text-base font-bold tracking-tight text-[#11163F]/90 dark:text-[#C9DFFF] sm:text-lg">
                  &ldquo;Don&apos;t just know the air. Know what to do about it.&rdquo;
                </p>

                <p className="max-w-lg text-[15px] leading-relaxed text-[#68748A] dark:text-[#C9DFFF]/80">
                  Real-time modeled air quality intelligence combining Copernicus CAMS environmental
                  data, Indian NAQI, US AQI, and EU AQI standards with clear daily guidance.
                </p>

                <div className="flex flex-wrap items-center gap-3.5 pt-1">
                  <button
                    type="button"
                    onClick={onExploreWorkspace}
                    className="bc-btn-primary group inline-flex min-h-[48px] items-center gap-2.5 rounded-full bg-[#11163F] px-7 py-3 text-sm font-semibold text-white shadow-[0_12px_28px_rgba(17,22,63,0.18)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#11163F] dark:bg-[#EAF3FF] dark:text-[#11163F]"
                  >
                    <span>Explore BreatheCity</span>
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectSection('learn')}
                    className="bc-btn-secondary inline-flex min-h-[48px] items-center gap-2 rounded-full border border-[#C9DFFF] bg-white/95 px-6 py-3 text-sm font-semibold text-[#11163F] shadow-[0_4px_14px_rgba(17,22,63,0.05)] hover:border-[#93C5FD] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#11163F] dark:border-[#24326B] dark:bg-[#192359]/80 dark:text-[#EAF3FF] dark:hover:bg-[#192359]"
                  >
                    <span>Learn about air quality</span>
                  </button>
                </div>
              </div>

              {/* Right Column: Interactive Sunlit Daytime 3D Earth */}
              <div className="relative flex h-[340px] items-center justify-center sm:h-[430px] lg:col-span-6 lg:h-[520px]">
                <Suspense
                  fallback={
                    <div className="flex h-64 w-64 items-center justify-center rounded-full border border-[#C9DFFF] bg-white/60 text-xs text-[#68748A]">
                      Initializing 3D Earth…
                    </div>
                  }
                >
                  <LandingEarthCanvas className="h-full w-full" />
                </Suspense>
              </div>
            </div>

            {/* Bottom Baseline Telemetry & Scroll Anchor */}
            <div className="bc-badge-enter mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#C9DFFF]/70 pt-4 text-xs dark:border-[#24326B]">
              <div className="inline-flex items-center gap-2 font-medium text-[#68748A] dark:text-[#C9DFFF]/80">
                <MapPin className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#93C5FD]" />
                <span>
                  Modeled city baseline: <strong className="text-[#11163F] dark:text-white">{currentLocation.name}</strong>
                  {currentAqiValue !== null
                    ? ` · ${currentAqiStandard === 'IN_NAQI' ? 'IN NAQI (24h Est.)' : currentAqiStandard === 'EU_EAQI' ? 'EU AQI' : 'US AQI'} ${currentAqiValue}${currentAqiCategory ? ` (${currentAqiCategory})` : ''}`
                    : ' · Regional modeled grid ready'}
                </span>
              </div>

              <button
                type="button"
                onClick={scrollToOverview}
                className="bc-nav-link group inline-flex items-center gap-1.5 font-medium text-[#68748A] hover:text-[#11163F] focus-visible:outline-2 focus-visible:outline-[#11163F] dark:text-[#C9DFFF]/75 dark:hover:text-white"
              >
                <span>Scroll to explore</span>
                <ArrowDown className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-y-0.5" />
              </button>
            </div>
          </div>
        </section>

        {/* Scroll-Revealed Architecture & Intelligence Capabilities */}
        <section id="landing-capabilities" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <RevealSection>
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wider text-[#68748A] uppercase dark:text-[#93C5FD]">
                Atmospheric Intelligence Suite
              </p>
              <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#11163F] dark:text-white sm:text-3xl">
                Built for everyday decisions, grounded in atmospheric science
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#68748A] dark:text-[#C9DFFF]/80">
                Every index label, modeled grid disclosure, and activity recommendation follows
                transparent environmental standards—without exaggerated claims or hidden math.
              </p>
            </div>
          </RevealSection>

          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2">
            {CAPABILITY_PILLARS.map((pillar, idx) => {
              const Icon = pillar.icon;
              return (
                <RevealSection key={pillar.title} delayMs={idx * 70}>
                  <div className="bc-card-hover group flex h-full flex-col justify-between rounded-3xl border border-[#DCEBFF] bg-white p-6 shadow-[0_10px_30px_rgba(17,22,63,0.04)] dark:border-[#24326B] dark:bg-[#11163F]/90">
                    <div>
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EAF3FF] text-[#11163F] transition-transform duration-200 group-hover:scale-105 dark:bg-[#192359] dark:text-[#93C5FD]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <h3 className="mt-4 font-display text-lg font-bold text-[#11163F] dark:text-white">
                        {pillar.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#68748A] dark:text-[#C9DFFF]/80">
                        {pillar.description}
                      </p>
                    </div>
                    <div className="mt-5 border-t border-[#EAF3FF] pt-4 dark:border-[#24326B]">
                      <button
                        type="button"
                        onClick={() => onSelectSection(pillar.target)}
                        className="bc-nav-link group/btn inline-flex items-center gap-1.5 text-xs font-semibold text-[#11163F] hover:text-[#2563EB] dark:text-[#93C5FD] dark:hover:text-white"
                      >
                        <span>{pillar.actionLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover/btn:translate-x-1" />
                      </button>
                    </div>
                  </div>
                </RevealSection>
              );
            })}
          </div>

          <RevealSection delayMs={120} className="mt-10">
            <div className="bc-card-hover flex flex-col items-start justify-between gap-5 rounded-3xl border border-[#C9DFFF] bg-white p-6 shadow-[0_12px_32px_rgba(17,22,63,0.06)] dark:border-[#24326B] dark:bg-[#11163F] sm:flex-row sm:items-center sm:p-8">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#2563EB] dark:text-[#93C5FD]">
                  <Activity className="h-4 w-4" />
                  <span>Live Telemetry Ready</span>
                </div>
                <h3 className="font-display text-xl font-bold text-[#11163F] dark:text-white">
                  Inspect {currentLocation.name}&apos;s live air quality and hourly plan
                </h3>
                <p className="text-xs text-[#68748A] dark:text-[#C9DFFF]/80">
                  Switch cities anytime across India or compare global benchmarks on the 3D Earth.
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={onExploreWorkspace}
                  className="bc-btn-primary inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#11163F] px-6 py-2.5 text-xs font-semibold text-white dark:bg-[#EAF3FF] dark:text-[#11163F]"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Enter Workspace</span>
                </button>
              </div>
            </div>
          </RevealSection>
        </section>
      </div>

      {/* Sticky Under-Page Reveal Footer */}
      <StickyRevealFooter
        onSelectSection={onSelectSection}
        theme={theme}
        onToggleTheme={onToggleTheme}
      />
    </div>
  );
};
