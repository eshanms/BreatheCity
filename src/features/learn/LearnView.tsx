import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Factory,
  HeartPulse,
  Layers,
  Search,
  ShieldCheck,
  Wind,
} from 'lucide-react';
import {
  formatLearnTopicLabel,
  HEALTH_IMPACT_TOPICS,
  LEARNING_REFERENCES,
  POLLUTANT_LEARNING_TOPICS,
  POLLUTION_SOURCE_TOPICS,
  SOLUTIONS_LAYERS,
  type LearnCategory,
} from '../../data/learningContent';
import { RevealSection } from '../../components/ui/RevealSection';

interface LearnViewProps {
  initialTopicSlug?: string | null;
  onClearInitialTopic?: () => void;
  onBackToDashboard?: () => void;
}

type CategoryFilter = 'all' | LearnCategory;

const FILTER_TABS: Array<{ id: CategoryFilter; label: string }> = [
  { id: 'all', label: 'All Topics' },
  { id: 'pollutants', label: 'Pollutants' },
  { id: 'sources', label: 'Pollution Sources' },
  { id: 'health', label: 'Health Impacts' },
  { id: 'solutions', label: 'Solutions & Prevention' },
];

export const LearnView: React.FC<LearnViewProps> = ({
  initialTopicSlug,
  onClearInitialTopic,
  onBackToDashboard,
}) => {
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedSlug, setExpandedSlug] = useState<string | null>(
    initialTopicSlug ?? 'pm2_5'
  );

  useEffect(() => {
    if (!initialTopicSlug) return;
    const isKnownPollutant = POLLUTANT_LEARNING_TOPICS.some((p) => p.slug === initialTopicSlug);
    const isKnownSource = POLLUTION_SOURCE_TOPICS.some((s) => s.slug === initialTopicSlug);
    const isKnownHealth = HEALTH_IMPACT_TOPICS.some((h) => h.slug === initialTopicSlug);
    const isKnownSolution = SOLUTIONS_LAYERS.some((sol) => sol.slug === initialTopicSlug);

    if (isKnownPollutant) {
      setCategory('pollutants');
      setExpandedSlug(initialTopicSlug);
    } else if (isKnownSource) {
      setCategory('sources');
      setExpandedSlug(initialTopicSlug);
    } else if (isKnownHealth) {
      setCategory('health');
      setExpandedSlug(initialTopicSlug);
    } else if (isKnownSolution) {
      setCategory('solutions');
      setExpandedSlug(initialTopicSlug);
    } else {
      setCategory('all');
      setExpandedSlug(null);
    }

    const timer = setTimeout(() => {
      const target = document.getElementById(`learn-topic-${initialTopicSlug}`);
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      onClearInitialTopic?.();
    }, 100);
    return () => clearTimeout(timer);
  }, [initialTopicSlug, onClearInitialTopic]);

  const query = searchQuery.trim().toLowerCase();

  const filteredPollutants = useMemo(() => {
    if (category !== 'all' && category !== 'pollutants') return [];
    if (!query) return POLLUTANT_LEARNING_TOPICS;
    return POLLUTANT_LEARNING_TOPICS.filter((p) =>
      `${p.formula} ${p.name} ${p.whatItIs} ${p.commonSources} ${p.healthEffects}`
        .toLowerCase()
        .includes(query)
    );
  }, [category, query]);

  const filteredSources = useMemo(() => {
    if (category !== 'all' && category !== 'sources') return [];
    if (!query) return POLLUTION_SOURCE_TOPICS;
    return POLLUTION_SOURCE_TOPICS.filter((s) =>
      `${s.title} ${s.scope} ${s.howGenerated} ${s.keyPollutants.join(' ')} ${s.whyItMatters}`
        .toLowerCase()
        .includes(query)
    );
  }, [category, query]);

  const filteredHealth = useMemo(() => {
    if (category !== 'all' && category !== 'health') return [];
    if (!query) return HEALTH_IMPACT_TOPICS;
    return HEALTH_IMPACT_TOPICS.filter((h) =>
      `${h.title} ${h.summary} ${h.details} ${h.practicalTakeaway}`
        .toLowerCase()
        .includes(query)
    );
  }, [category, query]);

  const filteredSolutions = useMemo(() => {
    if (category !== 'all' && category !== 'solutions') return [];
    if (!query) return SOLUTIONS_LAYERS;
    return SOLUTIONS_LAYERS.filter((sol) =>
      `${sol.layer} ${sol.tagline} ${sol.description} ${sol.actions.map((a) => `${a.title} ${a.impact}`).join(' ')}`
        .toLowerCase()
        .includes(query)
    );
  }, [category, query]);

  const totalMatches =
    filteredPollutants.length +
    filteredSources.length +
    filteredHealth.length +
    filteredSolutions.length;

  const jumpToRelated = (slug: string) => {
    setCategory('all');
    setSearchQuery('');
    setExpandedSlug(slug);
    setTimeout(() => {
      document.getElementById(`learn-topic-${slug}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 80);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-[#DCEBFF] pb-5 dark:border-[#1E2A5E] sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[#68748A] dark:text-[#94A3B8]">
            Learn &amp; Discover /{' '}
            <span className="font-semibold text-[#11163F] dark:text-[#F8FAFC]">
              Evidence-based guide
            </span>
          </p>
          <h1 className="bc-title-enter mt-1.5 font-display text-3xl font-extrabold tracking-tight text-[#11163F] dark:text-[#F8FAFC] sm:text-4xl">
            Understand the air around you.
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#68748A] dark:text-[#CBD5E1]">
            Explore major air pollutants, urban emission sources, health mechanisms, and how personal, community, and systemic actions work together.
          </p>
        </div>

        {onBackToDashboard && (
          <button
            type="button"
            onClick={onBackToDashboard}
            className="bc-btn-secondary inline-flex min-h-[42px] items-center gap-2 self-start rounded-full border border-[#DCEBFF] bg-white px-5 py-2 text-xs font-semibold text-[#11163F] shadow-xs hover:border-[#2563EB] dark:border-[#1E2A5E] dark:bg-[#11183D] dark:text-[#F8FAFC]"
          >
            <Activity className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
            <span>Back to Live Overview</span>
          </button>
        )}
      </div>

      {/* Interactive Search & Category Filter Controls */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div
          className="flex flex-wrap gap-2"
          role="tablist"
          aria-label="Learning topic categories"
        >
          {FILTER_TABS.map((tab) => {
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(tab.id)}
                className={`bc-tab min-h-[38px] rounded-full border px-4 py-1.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-[#2563EB] ${
                  active
                    ? 'border-[#11163F] bg-[#11163F] text-white dark:border-[#EAF3FF] dark:bg-[#EAF3FF] dark:text-[#11163F]'
                    : 'border-[#DCEBFF] bg-white text-[#68748A] hover:border-[#93C5FD] hover:text-[#11163F] dark:border-[#1E2A5E] dark:bg-[#11183D] dark:text-[#CBD5E1] dark:hover:text-[#F8FAFC]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:max-w-sm">
          <label htmlFor="learn-search-input" className="sr-only">
            Search pollutants, sources, health impacts, or solutions
          </label>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#68748A]" />
          <input
            id="learn-search-input"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search PM2.5, ozone, waste burning, masks…"
            className="bc-input h-11 w-full rounded-full border border-[#DCEBFF] bg-white pl-10 pr-4 text-sm text-[#11163F] placeholder:text-[#68748A]/70 focus:border-[#2563EB] focus:outline-none dark:border-[#1E2A5E] dark:bg-[#11183D] dark:text-[#F8FAFC] dark:placeholder:text-[#94A3B8]"
          />
        </div>
      </div>

      {/* Original Visual Explainers */}
      {(category === 'all' || category === 'pollutants' || category === 'health') && !query && (
        <RevealSection>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* SVG Diagram 1: Particle Size Comparison */}
            <div className="bc-card-hover rounded-[28px] border border-[#DCEBFF] bg-white p-5 shadow-[0_10px_30px_rgba(17,22,63,0.045)] dark:border-[#1E2A5E] dark:bg-[#11183D] sm:p-6">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#60A5FA]">
                Visual Scale Comparison
              </p>
              <h2 className="mt-1 font-display text-lg font-bold text-[#11163F] dark:text-[#F8FAFC]">
                How small is PM2.5 compared to a human hair?
              </h2>
              <p className="mt-1 text-xs text-[#68748A] dark:text-[#CBD5E1]">
                Proportional diameter illustration showing why fine particles bypass nasal filtration.
              </p>

              <div className="mt-4 overflow-hidden rounded-2xl border border-[#DCEBFF] bg-[#F4F8FF] p-4 dark:border-[#1E2A5E] dark:bg-[#0D1536]">
                <svg
                  viewBox="0 0 460 155"
                  className="h-auto w-full"
                  role="img"
                  aria-label="Scale diagram comparing a 70 micrometre human hair against 10 micrometre PM10 and 2.5 micrometre PM2.5 particles"
                >
                  {/* Human Hair (~50-70 µm circle) */}
                  <circle
                    cx="95"
                    cy="78"
                    r="56"
                    className="fill-[#DCEBFF] stroke-[#11163F]/25 dark:fill-[#1A265A] dark:stroke-[#94A3B8]/40"
                    strokeWidth="1.5"
                  />
                  <text
                    x="95"
                    y="74"
                    textAnchor="middle"
                    className="fill-[#11163F] dark:fill-[#F8FAFC]"
                    fontSize="12"
                    fontWeight="700"
                  >
                    Human Hair
                  </text>
                  <text
                    x="95"
                    y="92"
                    textAnchor="middle"
                    className="fill-[#68748A] dark:fill-[#CBD5E1]"
                    fontSize="10"
                    fontFamily="monospace"
                  >
                    ~50–70 µm
                  </text>

                  {/* PM10 */}
                  <circle
                    cx="242"
                    cy="78"
                    r="14"
                    fill="#D97706"
                    fillOpacity="0.88"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                  <line
                    x1="242"
                    y1="62"
                    x2="242"
                    y2="36"
                    className="stroke-[#68748A]/50 dark:stroke-[#94A3B8]/50"
                    strokeDasharray="2 2"
                  />
                  <text
                    x="242"
                    y="28"
                    textAnchor="middle"
                    className="fill-[#11163F] dark:fill-[#F8FAFC]"
                    fontSize="11"
                    fontWeight="700"
                  >
                    PM10 (&lt;= 10 µm)
                  </text>
                  <text
                    x="242"
                    y="114"
                    textAnchor="middle"
                    className="fill-[#11163F] dark:fill-[#F8FAFC]"
                    fontSize="10"
                    fontWeight="600"
                  >
                    Road &amp; construction dust
                  </text>
                  <text
                    x="242"
                    y="128"
                    textAnchor="middle"
                    className="fill-[#68748A] dark:fill-[#94A3B8]"
                    fontSize="9.5"
                  >
                    Trapped in nose / upper airway
                  </text>

                  {/* PM2.5 */}
                  <circle cx="385" cy="78" r="4.5" fill="#2563EB" />
                  <circle
                    cx="385"
                    cy="78"
                    r="10"
                    fill="none"
                    stroke="#2563EB"
                    strokeOpacity="0.45"
                    strokeDasharray="2 2"
                  />
                  <line
                    x1="385"
                    y1="65"
                    x2="385"
                    y2="36"
                    stroke="#2563EB"
                    strokeOpacity="0.65"
                    strokeDasharray="2 2"
                  />
                  <text
                    x="385"
                    y="28"
                    textAnchor="middle"
                    className="fill-[#2563EB] dark:fill-[#60A5FA]"
                    fontSize="11"
                    fontWeight="700"
                  >
                    PM2.5 (&lt;= 2.5 µm)
                  </text>
                  <text
                    x="385"
                    y="114"
                    textAnchor="middle"
                    className="fill-[#11163F] dark:fill-[#F8FAFC]"
                    fontSize="10"
                    fontWeight="600"
                  >
                    Combustion &amp; haze
                  </text>
                  <text
                    x="385"
                    y="128"
                    textAnchor="middle"
                    className="fill-[#68748A] dark:fill-[#94A3B8]"
                    fontSize="9.5"
                  >
                    Reaches deep lung alveoli
                  </text>
                </svg>
              </div>
            </div>

            {/* SVG Diagram 2: Concentric Exposure & Action Layers */}
            <div className="bc-card-hover rounded-[28px] border border-[#DCEBFF] bg-white p-5 shadow-[0_10px_30px_rgba(17,22,63,0.045)] dark:border-[#1E2A5E] dark:bg-[#11183D] sm:p-6">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#60A5FA]">
                How Clean Air Works
              </p>
              <h2 className="mt-1 font-display text-lg font-bold text-[#11163F] dark:text-[#F8FAFC]">
                Three complementary layers of protection
              </h2>
              <p className="mt-1 text-xs text-[#68748A] dark:text-[#CBD5E1]">
                Personal actions protect your lungs today; community and systemic action cut emissions across the airshed.
              </p>

              <div className="mt-4 overflow-hidden rounded-2xl border border-[#DCEBFF] bg-[#F4F8FF] p-4 dark:border-[#1E2A5E] dark:bg-[#0D1536]">
                <svg
                  viewBox="0 0 460 155"
                  className="h-auto w-full"
                  role="img"
                  aria-label="Three nested layers: Personal protection inside Community action inside Systemic airshed policy"
                >
                  <rect
                    x="14"
                    y="14"
                    width="432"
                    height="127"
                    rx="18"
                    className="fill-[#EAF3FF] stroke-[#C9DFFF] dark:fill-[#131E4B] dark:stroke-[#2A3B7A]"
                    strokeWidth="1.5"
                  />
                  <text
                    x="28"
                    y="34"
                    className="fill-[#68748A] dark:fill-[#CBD5E1]"
                    fontSize="10"
                    fontWeight="700"
                  >
                    SYSTEMIC LAYER — Clean transit, industrial scrubbers, clean cooking &amp; grid power
                  </text>

                  <rect
                    x="28"
                    y="46"
                    width="404"
                    height="82"
                    rx="14"
                    className="fill-[#DCEBFF] stroke-[#93C5FD] dark:fill-[#1A2861] dark:stroke-[#3B82F6]/50"
                    strokeWidth="1.2"
                  />
                  <text
                    x="42"
                    y="66"
                    className="fill-[#11163F] dark:fill-[#F8FAFC]"
                    fontSize="10"
                    fontWeight="700"
                  >
                    COMMUNITY LAYER — Stop waste burning, dust control, green school zones
                  </text>

                  <rect
                    x="42"
                    y="78"
                    width="376"
                    height="38"
                    rx="10"
                    className="fill-[#11163F] dark:fill-[#EAF3FF]"
                  />
                  <text
                    x="230"
                    y="101"
                    textAnchor="middle"
                    className="fill-white dark:fill-[#11163F]"
                    fontSize="10.5"
                    fontWeight="700"
                  >
                    PERSONAL LAYER — Timing outdoor activity, N95 masks, indoor filtration
                  </text>
                </svg>
              </div>
            </div>
          </div>
        </RevealSection>
      )}

      {totalMatches === 0 && (
        <div className="rounded-[28px] border border-dashed border-[#C9DFFF] bg-white p-10 text-center dark:border-[#1E2A5E] dark:bg-[#11183D]">
          <p className="text-sm font-medium text-[#68748A] dark:text-[#CBD5E1]">
            No topics matched &ldquo;{searchQuery}&rdquo;. Try searching for PM2.5, ozone, traffic, masks, or asthma.
          </p>
        </div>
      )}

      {/* A. Know the Pollutants */}
      {filteredPollutants.length > 0 && (
        <section aria-labelledby="learn-pollutants-heading" className="space-y-4">
          <div className="flex items-center gap-2.5">
            <Wind className="h-5 w-5 text-[#2563EB] dark:text-[#60A5FA]" />
            <h2
              id="learn-pollutants-heading"
              className="bc-heading-enter font-display text-2xl font-bold text-[#11163F] dark:text-[#F8FAFC]"
            >
              Know the Pollutants
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredPollutants.map((item) => {
              const isExpanded = expandedSlug === item.slug;
              return (
                <article
                  key={item.slug}
                  id={`learn-topic-${item.slug}`}
                  className={`bc-card-hover rounded-3xl border p-5 sm:p-6 ${
                    isExpanded
                      ? 'border-[#2563EB]/45 bg-white shadow-[0_12px_32px_rgba(17,22,63,0.06)] dark:border-[#60A5FA]/50 dark:bg-[#11183D] md:col-span-2'
                      : 'border-[#DCEBFF] bg-white shadow-[0_6px_20px_rgba(17,22,63,0.03)] dark:border-[#1E2A5E] dark:bg-[#11183D]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="rounded-lg bg-[#11163F] px-2.5 py-1 font-mono text-xs font-bold text-white dark:bg-[#EAF3FF] dark:text-[#11163F]">
                          {item.formula}
                        </span>
                        <span className="font-mono text-xs text-[#68748A] dark:text-[#94A3B8]">
                          Unit: {item.unit}
                        </span>
                      </div>
                      <h3 className="mt-2 font-display text-lg font-bold text-[#11163F] dark:text-[#F8FAFC]">
                        {item.name}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-[#68748A] dark:text-[#CBD5E1]">
                        {item.whatItIs}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setExpandedSlug((prev) => (prev === item.slug ? null : item.slug))}
                      aria-expanded={isExpanded}
                      className="bc-tab inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border border-[#DCEBFF] bg-[#F8FBFF] px-3.5 py-1.5 text-xs font-semibold text-[#11163F] hover:border-[#2563EB] dark:border-[#1E2A5E] dark:bg-[#0D1536] dark:text-[#F8FAFC]"
                    >
                      <span>{isExpanded ? 'Hide Guide' : 'Deep Dive'}</span>
                      {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="animate-view-enter mt-5 space-y-4 border-t border-[#EAF3FF] pt-5 dark:border-[#1E2A5E]">
                      <div className="flex flex-wrap gap-3 font-mono text-xs font-medium text-[#2563EB] dark:text-[#60A5FA]">
                        <span>{item.cpcbGuideline}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.whoGuideline}</span>
                      </div>

                      <div className="grid grid-cols-1 gap-4 text-xs leading-relaxed sm:grid-cols-2 lg:grid-cols-3">
                        <div>
                          <p className="font-semibold text-[#11163F] dark:text-[#F8FAFC]">How it forms</p>
                          <p className="mt-1 text-[#68748A] dark:text-[#CBD5E1]">{item.formation}</p>
                        </div>
                        <div>
                          <p className="font-semibold text-[#11163F] dark:text-[#F8FAFC]">Common sources</p>
                          <p className="mt-1 text-[#68748A] dark:text-[#CBD5E1]">{item.commonSources}</p>
                        </div>
                        <div>
                          <p className="font-semibold text-[#11163F] dark:text-[#F8FAFC]">Exposure routes</p>
                          <p className="mt-1 text-[#68748A] dark:text-[#CBD5E1]">{item.exposureRoutes}</p>
                        </div>
                        <div>
                          <p className="font-semibold text-[#11163F] dark:text-[#F8FAFC]">Potential health effects</p>
                          <p className="mt-1 text-[#68748A] dark:text-[#CBD5E1]">{item.healthEffects}</p>
                        </div>
                        <div>
                          <p className="font-semibold text-[#11163F] dark:text-[#F8FAFC]">Environmental effects</p>
                          <p className="mt-1 text-[#68748A] dark:text-[#CBD5E1]">{item.environmentalEffects}</p>
                        </div>
                        <div>
                          <p className="font-semibold text-[#11163F] dark:text-[#F8FAFC]">Reduce personal exposure</p>
                          <p className="mt-1 text-[#68748A] dark:text-[#CBD5E1]">{item.exposureReduction}</p>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-[#DCEBFF] bg-[#F4F8FF] p-4 text-xs dark:border-[#1E2A5E] dark:bg-[#0D1536]">
                        <p className="font-semibold text-[#11163F] dark:text-[#F8FAFC]">
                          Interpreting Measured vs. Modeled Readings
                        </p>
                        <p className="mt-1 leading-relaxed text-[#68748A] dark:text-[#CBD5E1]">
                          {item.readingInterpretation}
                        </p>
                      </div>

                      {item.relatedSlugs.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="text-[#68748A] dark:text-[#94A3B8]">Related:</span>
                          {item.relatedSlugs.map((rel) => (
                            <button
                              key={rel}
                              type="button"
                              onClick={() => jumpToRelated(rel)}
                              className="bc-tab relative min-h-[32px] rounded-full border border-[#DCEBFF] bg-[#F8FBFF] px-3 py-1 text-[11px] font-semibold text-[#2563EB] hover:border-[#2563EB] before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-[''] dark:border-[#1E2A5E] dark:bg-[#0D1536] dark:text-[#60A5FA]"
                            >
                              {formatLearnTopicLabel(rel)}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* B. Understand Pollution Sources */}
      {filteredSources.length > 0 && (
        <section aria-labelledby="learn-sources-heading" className="space-y-4">
          <div className="flex items-center gap-2.5">
            <Factory className="h-5 w-5 text-[#2563EB] dark:text-[#60A5FA]" />
            <h2
              id="learn-sources-heading"
              className="bc-heading-enter font-display text-2xl font-bold text-[#11163F] dark:text-[#F8FAFC]"
            >
              Understand Pollution Sources
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredSources.map((src) => {
              const isExpanded = expandedSlug === src.slug;
              return (
                <article
                  key={src.slug}
                  id={`learn-topic-${src.slug}`}
                  className="bc-card-hover flex flex-col justify-between rounded-3xl border border-[#DCEBFF] bg-white p-5 shadow-[0_6px_20px_rgba(17,22,63,0.03)] dark:border-[#1E2A5E] dark:bg-[#11183D]"
                >
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#60A5FA]">
                      {src.scope}
                    </p>
                    <h3 className="mt-1 font-display text-lg font-bold text-[#11163F] dark:text-[#F8FAFC]">
                      {src.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#68748A] dark:text-[#CBD5E1]">
                      {src.howGenerated}
                    </p>

                    <p className="mt-3 font-mono text-[11px] text-[#68748A] dark:text-[#94A3B8]">
                      Key pollutants: {src.keyPollutants.join(' · ')}
                    </p>

                    {isExpanded && (
                      <div className="animate-view-enter mt-4 space-y-3 border-t border-[#EAF3FF] pt-3 text-xs leading-relaxed dark:border-[#1E2A5E]">
                        <div>
                          <p className="font-semibold text-[#11163F] dark:text-[#F8FAFC]">Why it matters</p>
                          <p className="mt-0.5 text-[#68748A] dark:text-[#CBD5E1]">{src.whyItMatters}</p>
                        </div>
                        <div>
                          <p className="font-semibold text-[#11163F] dark:text-[#F8FAFC]">Prevention &amp; controls</p>
                          <p className="mt-0.5 text-[#68748A] dark:text-[#CBD5E1]">{src.preventionMeasures}</p>
                        </div>
                        <p className="rounded-xl border border-[#EAF3FF] bg-[#F4F8FF] p-2.5 text-[11px] text-[#68748A] dark:border-[#1E2A5E] dark:bg-[#0D1536] dark:text-[#94A3B8]">
                          Context: {src.caveat}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 border-t border-[#EAF3FF] pt-3 dark:border-[#1E2A5E]">
                    <button
                      type="button"
                      onClick={() => setExpandedSlug((prev) => (prev === src.slug ? null : src.slug))}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#11163F] hover:text-[#2563EB] dark:text-[#60A5FA]"
                    >
                      <span>{isExpanded ? 'Show less' : 'Why it matters & prevention'}</span>
                      {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* C. Understand Health Impacts */}
      {filteredHealth.length > 0 && (
        <section aria-labelledby="learn-health-heading" className="space-y-4">
          <div className="flex items-center gap-2.5">
            <HeartPulse className="h-5 w-5 text-[#2563EB] dark:text-[#60A5FA]" />
            <h2
              id="learn-health-heading"
              className="bc-heading-enter font-display text-2xl font-bold text-[#11163F] dark:text-[#F8FAFC]"
            >
              Understand Health Impacts
            </h2>
          </div>

          {/* Transparent Medical Evidence vs. Guidance Disclaimer */}
          <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-xs leading-relaxed text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-100">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
            <div>
              <p className="font-semibold text-[#11163F] dark:text-amber-50">
                Scientific Consensus vs. Clinical Care
              </p>
              <p className="mt-0.5">
                The summaries below reflect established epidemiological findings from the WHO, CPCB, and US EPA. They are designed for everyday environmental awareness and exposure reduction—not medical diagnosis or treatment. If you experience chest pain, persistent wheezing, or acute breathing distress, consult a qualified clinician.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredHealth.map((h) => (
              <article
                key={h.slug}
                id={`learn-topic-${h.slug}`}
                className="bc-card-hover rounded-3xl border border-[#DCEBFF] bg-white p-5 shadow-[0_6px_20px_rgba(17,22,63,0.03)] dark:border-[#1E2A5E] dark:bg-[#11183D] sm:p-6"
              >
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#60A5FA]">
                  {h.horizon}
                </p>
                <h3 className="mt-1 font-display text-lg font-bold text-[#11163F] dark:text-[#F8FAFC]">
                  {h.title}
                </h3>
                <p className="mt-2 text-sm font-medium text-[#11163F] dark:text-[#F8FAFC]">
                  {h.summary}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-[#68748A] dark:text-[#CBD5E1]">
                  {h.details}
                </p>
                <div className="mt-4 rounded-2xl border border-[#DCEBFF] bg-[#F4F8FF] p-3 text-xs dark:border-[#1E2A5E] dark:bg-[#0D1536]">
                  <span className="font-semibold text-[#11163F] dark:text-[#F8FAFC]">Takeaway: </span>
                  <span className="text-[#68748A] dark:text-[#CBD5E1]">{h.practicalTakeaway}</span>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* D. Solutions & Prevention */}
      {filteredSolutions.length > 0 && (
        <section aria-labelledby="learn-solutions-heading" className="space-y-4">
          <div className="flex items-center gap-2.5">
            <Layers className="h-5 w-5 text-[#2563EB] dark:text-[#60A5FA]" />
            <h2
              id="learn-solutions-heading"
              className="bc-heading-enter font-display text-2xl font-bold text-[#11163F] dark:text-[#F8FAFC]"
            >
              Solutions &amp; Prevention
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {filteredSolutions.map((sol) => (
              <article
                key={sol.slug}
                id={`learn-topic-${sol.slug}`}
                className="bc-card-hover flex flex-col justify-between rounded-3xl border border-[#DCEBFF] bg-white p-5 shadow-[0_6px_20px_rgba(17,22,63,0.03)] dark:border-[#1E2A5E] dark:bg-[#11183D] sm:p-6"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#2563EB] dark:text-[#60A5FA]">
                    <ShieldCheck className="h-4 w-4" />
                    <span>{sol.layer}</span>
                  </div>
                  <h3 className="mt-2 font-display text-lg font-bold text-[#11163F] dark:text-[#F8FAFC]">
                    {sol.tagline}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#68748A] dark:text-[#CBD5E1]">
                    {sol.description}
                  </p>

                  <ul className="mt-4 space-y-3 border-t border-[#EAF3FF] pt-4 dark:border-[#1E2A5E]">
                    {sol.actions.map((act) => (
                      <li key={act.title} className="text-xs leading-relaxed">
                        <p className="font-semibold text-[#11163F] dark:text-[#F8FAFC]">{act.title}</p>
                        <p className="mt-0.5 text-[#68748A] dark:text-[#CBD5E1]">{act.impact}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Scientific References Footer Card */}
      <section className="bc-card-hover rounded-3xl border border-[#DCEBFF] bg-white p-5 shadow-[0_6px_20px_rgba(17,22,63,0.03)] dark:border-[#1E2A5E] dark:bg-[#11183D] sm:p-6">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#60A5FA]">
          <BookOpen className="h-4 w-4" />
          <span>Authoritative Reference Frameworks</span>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {LEARNING_REFERENCES.map((ref) => (
            <div key={ref.title} className="text-xs">
              <p className="font-semibold text-[#11163F] dark:text-[#F8FAFC]">{ref.title}</p>
              <p className="mt-0.5 text-[#68748A] dark:text-[#94A3B8]">{ref.detail}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
