import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Clock,
  Cpu,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { NormalizedAirQualityData } from '../../types/airQuality';
import type {
  AdvisorMessage,
  AdvisorStructuredResponse,
  EnvironmentalContext,
} from '../../types/advisor';
import type { ActivityType, DecisionResult, SensitivityGroup } from '../../types/decision';
import { buildEnvironmentalContext } from '../../services/ai/contextBuilder';
import { askAirQualityAdvisor } from '../../services/ai/advisorService';
import { AdvisorSessionController } from '../../services/ai/advisorSession';
import {
  assessSymptomSafety,
  buildEmergencyGuardrailResponse,
  buildNonUrgentSymptomGuardrailResponse,
} from '../../services/ai/safetyGuardrail';

interface AdvisorViewProps {
  data: NormalizedAirQualityData;
  decision: DecisionResult;
  activity: ActivityType;
  sensitivity: SensitivityGroup;
}

const SUGGESTED_QUESTIONS: string[] = [
  'Can I go running right now?',
  'Why is the air quality like this today?',
  'Is tomorrow better for outdoor activities?',
  'How can I reduce exposure on my commute?',
  'Explain PM2.5 like I’m new to this.',
];

function buildDegradedFallback(
  context: EnvironmentalContext,
  decision: DecisionResult,
  question?: string
): AdvisorStructuredResponse {
  if (question) {
    const safety = assessSymptomSafety(question);
    if (safety.severity === 'urgent_emergency') {
      return buildEmergencyGuardrailResponse(context);
    }
    if (safety.severity === 'non_urgent_symptom') {
      return buildNonUrgentSymptomGuardrailResponse(context, decision);
    }
  }

  const aqiText =
    context.airQuality.aqiValue !== null
      ? `${context.airQuality.standardName} ${context.airQuality.aqiValue} (${context.airQuality.categoryLabel})`
      : 'unavailable';

  return {
    recommendation: `${decision.outcome}: ${decision.recommendation}`,
    why: `Current baseline in ${context.location.name} is ${aqiText}${
      context.airQuality.dominantPollutantLabel
        ? ` driven primarily by ${context.airQuality.dominantPollutantLabel}`
        : ''
    }. ${decision.reasons.join(' ')}`,
    whatYouCanDo: decision.adjustments,
    betterTiming:
      context.forecast.bestWindowTime && context.forecast.bestWindowAqi !== null
        ? `Cleanest upcoming modeled window is ${context.forecast.bestWindowTime} (US AQI ${context.forecast.bestWindowAqi}).`
        : context.forecast.summaryText,
    cautionFactors: [
      context.weather.windSpeedKmh !== null
        ? `Wind speed: ${context.weather.windSpeedKmh.toFixed(1)} km/h`
        : 'Wind speed unavailable',
      `Data origin: ${context.airQuality.dataType} (${context.airQuality.providerName})`,
    ],
    groundingNote: `Deterministic rule-based guidance grounded in ${context.airQuality.dataType} telemetry from ${context.airQuality.providerName}.`,
    followUpQuestions: [
      'Can I go running right now?',
      'Is tomorrow better for outdoor activities?',
    ],
    isAiGenerated: false,
    sourceType: 'deterministic-fallback',
  };
}

export const AdvisorView: React.FC<AdvisorViewProps> = ({
  data,
  decision,
  activity,
  sensitivity,
}) => {
  const sessionRef = useRef<AdvisorSessionController | null>(null);
  if (!sessionRef.current) {
    sessionRef.current = new AdvisorSessionController(
      data.location.id,
      askAirQualityAdvisor,
      buildDegradedFallback
    );
  }

  const [messages, setMessages] = useState<AdvisorMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [showContext, setShowContext] = useState(false);

  useEffect(() => {
    const session = sessionRef.current!;
    const unsubscribe = session.subscribe((snap) => {
      setMessages(snap.messages);
      setLoading(snap.loading);
    });
    return () => {
      unsubscribe();
      session.dispose();
    };
  }, []);

  useEffect(() => {
    sessionRef.current?.switchCity(data.location.id);
    setInput('');
  }, [data.location.id]);

  const context = useMemo(
    () => buildEnvironmentalContext(data, decision, activity, sensitivity),
    [data, decision, activity, sensitivity]
  );

  const handleAsk = async (questionText: string, retryMessageId?: string) => {
    const trimmed = questionText.trim();
    const session = sessionRef.current;
    if (!trimmed || !session || session.getSnapshot().loading) return;
    if (!retryMessageId) {
      setInput('');
    }
    await session.ask(trimmed, context, decision, retryMessageId);
  };

  return (
    <div className="space-y-6">
      {/* Breadcrumb + Header matching ai-advisor reference */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <p className="font-medium text-[#68748A] dark:text-[#C9DFFF]/75">
            AI Advisor / <span className="font-semibold text-[#11163F] dark:text-white">Ask about your air</span>
          </p>
          <span className="bc-badge-enter rounded-full border border-[#C9DFFF] bg-white/85 px-3 py-1 text-[11px] font-medium text-[#68748A] dark:border-[#24326B] dark:bg-[#11163F] dark:text-[#C9DFFF]/80">
            Grounded Gemini guidance · {data.location.name}
          </span>
        </div>

        <div>
          <h1 className="bc-title-enter font-display text-3xl font-extrabold tracking-tight text-[#11163F] dark:text-white sm:text-4xl">
            Make sense of the invisible.
          </h1>
          <p className="mt-1 text-sm text-[#68748A] dark:text-[#C9DFFF]/80">
            Ask a practical question. Get an explanation grounded directly in {data.location.name}&apos;s live telemetry and decision engine.
          </p>
        </div>
      </div>

      {/* 2-Column Split Matching Reference: Context Sidebar (4 cols) + Conversation (8 cols) */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left Context & Suggested Questions Card */}
        <aside className="bc-card-hover rounded-3xl border border-[#DCEBFF] bg-white p-6 shadow-[0_10px_30px_rgba(17,22,63,0.045)] dark:border-[#24326B] dark:bg-[#11163F]/95 lg:col-span-4">
          <p className="text-[11px] font-semibold tracking-[0.1em] text-[#68748A] uppercase dark:text-[#C9DFFF]/75">
            Context supplied to the advisor
          </p>
          <h2 className="mt-1.5 font-display text-2xl font-extrabold text-[#11163F] dark:text-white">
            {data.location.name}
            {data.location.country ? `, ${data.location.country}` : ''}
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#68748A] dark:text-[#C9DFFF]/80">
            The advisor receives the selected city, live AQI, pollutant breakdown, weather dispersion, forecast windows, and engine decision.
          </p>

          <dl className="mt-4 divide-y divide-[#EAF3FF] text-xs dark:divide-[#24326B]">
            <div className="flex items-center justify-between gap-2 py-2.5">
              <dt className="text-[#68748A] dark:text-[#C9DFFF]/75">Air display</dt>
              <dd className="font-mono font-semibold text-[#11163F] dark:text-white">
                {context.airQuality.standardName} · {context.airQuality.aqiValue ?? 'N/A'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2 py-2.5">
              <dt className="text-[#68748A] dark:text-[#C9DFFF]/75">Dominant signal</dt>
              <dd className="font-mono font-semibold text-[#11163F] dark:text-white">
                {context.airQuality.dominantPollutantLabel ?? 'Unavailable'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2 py-2.5">
              <dt className="text-[#68748A] dark:text-[#C9DFFF]/75">Decision engine</dt>
              <dd className="font-mono font-semibold text-[#11163F] dark:text-white">
                {context.decision.outcome}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2 py-2.5">
              <dt className="text-[#68748A] dark:text-[#C9DFFF]/75">Best window</dt>
              <dd className="font-mono font-semibold text-[#11163F] dark:text-white">
                {context.forecast.bestWindowTime ?? 'See forecast'}
              </dd>
            </div>
          </dl>

          <div className="mt-3">
            <button
              type="button"
              onClick={() => setShowContext((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:underline dark:text-[#93C5FD]"
            >
              <span>{showContext ? 'Hide JSON context' : 'Inspect payload'}</span>
              {showContext ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
            {showContext && (
              <pre className="mt-3 max-h-56 overflow-auto rounded-2xl border border-[#DCEBFF] bg-[#EAF3FF]/45 p-3 font-mono text-[10px] leading-relaxed text-[#11163F] dark:border-[#24326B] dark:bg-[#0B122A] dark:text-[#C9DFFF]">
                {JSON.stringify(context, null, 2)}
              </pre>
            )}
          </div>

          <div className="mt-6 border-t border-[#EAF3FF] pt-5 dark:border-[#24326B]">
            <p className="mb-3 text-[11px] font-semibold tracking-[0.1em] text-[#68748A] uppercase dark:text-[#C9DFFF]/75">
              Suggested questions
            </p>
            <div className="space-y-2">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={loading}
                  onClick={() => void handleAsk(q)}
                  className="bc-card-interactive w-full rounded-2xl border border-[#DCEBFF] bg-[#EAF3FF]/45 px-4 py-2.5 text-left text-xs font-semibold text-[#11163F] hover:bg-[#EAF3FF] disabled:opacity-50 dark:border-[#24326B] dark:bg-[#192359]/60 dark:text-[#EAF3FF] dark:hover:bg-[#192359]"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Right Conversation Panel */}
        <section className="bc-card-hover flex min-h-[540px] flex-col justify-between overflow-hidden rounded-3xl border border-[#DCEBFF] bg-white shadow-[0_10px_30px_rgba(17,22,63,0.045)] dark:border-[#24326B] dark:bg-[#11163F]/95 lg:col-span-8">
          <div className="flex items-center justify-between gap-2 border-b border-[#EAF3FF] px-6 py-4 dark:border-[#24326B]">
            <h2 className="font-display text-lg font-extrabold text-[#11163F] dark:text-white">
              BreatheCity Advisor
            </h2>
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              Grounded context ready
            </span>
          </div>

          <div className="flex-1 space-y-5 p-5 sm:p-6">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col justify-center space-y-4 py-8 text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EAF3FF] text-[#2563EB] dark:bg-[#192359] dark:text-[#93C5FD]">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div className="mx-auto max-w-md space-y-1.5">
                  <p className="font-display text-base font-bold text-[#11163F] dark:text-white">
                    Ask anything about {data.location.name}&apos;s air quality
                  </p>
                  <p className="text-xs leading-relaxed text-[#68748A] dark:text-[#C9DFFF]/80">
                    Pick a suggested question on the left or type your own below. Responses explain the current pollutants, forecast timing, and practical steps without overriding the deterministic safety engine.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {messages.map((msg) => {
                  const isGuardrail = msg.sourceType === 'deterministic-guardrail';
                  const isUrgentGuardrail =
                    isGuardrail && msg.structured?.safetyLevel === 'urgent_emergency';
                  const isFallback = msg.sourceType === 'deterministic-fallback' || msg.isError;
                  return (
                    <div
                      key={msg.id}
                      className={`animate-view-enter flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      {msg.role === 'user' ? (
                        <div className="max-w-[85%] rounded-2xl bg-[#11163F] px-4 py-3 text-sm font-medium text-white shadow-sm dark:bg-[#2563EB] sm:max-w-lg">
                          {msg.content}
                        </div>
                      ) : (
                        <div className="w-full max-w-2xl space-y-4 rounded-2xl border border-[#DCEBFF] bg-[#EAF3FF]/35 p-4 dark:border-[#24326B] dark:bg-[#192359]/45 sm:p-5">
                          {/* Explicit Source Banner: Safety Guardrail vs Deterministic Fallback vs Gemini AI */}
                          {isGuardrail ? (
                            <div
                              role="alert"
                              className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
                                isUrgentGuardrail
                                  ? 'border-rose-300 bg-rose-50 text-rose-950 dark:border-rose-800/70 dark:bg-rose-950/55 dark:text-rose-100'
                                  : 'border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/45 dark:text-amber-200'
                              }`}
                            >
                              <AlertCircle
                                className={`mt-0.5 h-4 w-4 shrink-0 ${
                                  isUrgentGuardrail
                                    ? 'text-rose-700 dark:text-rose-300'
                                    : 'text-amber-700 dark:text-amber-300'
                                }`}
                              />
                              <div>
                                <p className="font-semibold">
                                  {isUrgentGuardrail
                                    ? 'Urgent Medical Safety Guardrail (Deterministic — Not AI)'
                                    : 'Symptom Safety Guidance (Deterministic Guardrail — Not AI)'}
                                </p>
                                <p className="mt-0.5 opacity-90">
                                  {isUrgentGuardrail
                                    ? 'Urgent medical safety guidance takes precedence over air quality scores and activity planning.'
                                    : 'Exposure symptom guidance takes precedence over outdoor activity scheduling.'}
                                </p>
                              </div>
                            </div>
                          ) : isFallback ? (
                            <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/45 dark:text-amber-200">
                              <div className="flex items-start gap-2.5">
                                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
                                <div>
                                  <p className="font-semibold">
                                    Local Environmental Guidance (Deterministic Fallback — Not AI)
                                  </p>
                                  <p className="mt-0.5 opacity-90">
                                    Live Gemini AI is temporarily unavailable ({msg.content}). Showing rule-based guidance from {data.location.name}&apos;s telemetry.
                                  </p>
                                </div>
                              </div>
                              {msg.failedQuestion && (
                                <button
                                  type="button"
                                  onClick={() => void handleAsk(msg.failedQuestion!, msg.id)}
                                  disabled={loading}
                                  className="bc-btn-secondary inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-amber-300 bg-white px-3 py-1 font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50 dark:border-amber-700 dark:bg-amber-900/50 dark:text-amber-100"
                                >
                                  <RefreshCw className="h-3 w-3" />
                                  <span>Retry AI</span>
                                </button>
                              )}
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCEBFF] pb-2.5 text-xs dark:border-[#24326B]">
                              <span className="inline-flex items-center gap-1.5 font-semibold text-[#2563EB] dark:text-[#93C5FD]">
                                <Sparkles className="h-3.5 w-3.5" />
                                <span>AI-Assisted Guidance</span>
                              </span>
                              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#68748A] dark:text-[#C9DFFF]/75">
                                <Cpu className="h-3 w-3" />
                                <span>{msg.structured?.modelUsed ?? 'Gemini'}</span>
                              </span>
                            </div>
                          )}

                          {msg.structured && (
                            <>
                              <div>
                                <p className="text-[11px] font-semibold tracking-wider text-[#68748A] uppercase dark:text-[#C9DFFF]/75">
                                  Recommendation
                                </p>
                                <p className="mt-1 font-display text-base font-bold leading-relaxed text-[#11163F] dark:text-white">
                                  {msg.structured.recommendation}
                                </p>
                              </div>

                              <div className="border-t border-[#DCEBFF] pt-3 dark:border-[#24326B]">
                                <p className="text-[11px] font-semibold tracking-wider text-[#68748A] uppercase dark:text-[#C9DFFF]/75">
                                  Why
                                </p>
                                <p className="mt-1 text-sm leading-relaxed text-[#11163F]/85 dark:text-[#EAF3FF]/90">
                                  {msg.structured.why}
                                </p>
                              </div>

                              {msg.structured.whatYouCanDo.length > 0 && (
                                <div className="border-t border-[#DCEBFF] pt-3 dark:border-[#24326B]">
                                  <p className="text-[11px] font-semibold tracking-wider text-[#68748A] uppercase dark:text-[#C9DFFF]/75">
                                    What you can do
                                  </p>
                                  <ul className="mt-1.5 space-y-1 text-sm text-[#11163F]/85 dark:text-[#EAF3FF]/90">
                                    {msg.structured.whatYouCanDo.map((action, idx) => (
                                      <li key={idx} className="leading-snug">
                                        — {action}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}

                              <div className="rounded-xl border border-[#DCEBFF] bg-white p-3.5 dark:border-[#24326B] dark:bg-[#11163F]">
                                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] dark:text-[#93C5FD]">
                                  <Clock className="h-3.5 w-3.5" />
                                  <span>Better timing</span>
                                </div>
                                <p className="mt-1 text-xs leading-relaxed text-[#68748A] dark:text-[#C9DFFF]/80">
                                  {msg.structured.betterTiming}
                                </p>
                              </div>

                              {msg.structured.cautionFactors.length > 0 && (
                                <ul className="space-y-1 text-xs text-[#68748A] dark:text-[#C9DFFF]/75">
                                  {msg.structured.cautionFactors.map((f, i) => (
                                    <li key={i}>· {f}</li>
                                  ))}
                                </ul>
                              )}

                              <div className="flex items-center gap-1.5 text-[11px] text-[#68748A] dark:text-[#C9DFFF]/70">
                                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                                <span>{msg.structured.groundingNote}</span>
                              </div>

                              {msg.structured.followUpQuestions.length > 0 && (
                                <div className="border-t border-[#DCEBFF] pt-3 dark:border-[#24326B]">
                                  <p className="mb-2 text-[11px] font-medium text-[#68748A] dark:text-[#C9DFFF]/70">
                                    Follow-up suggestions
                                  </p>
                                  <div className="flex flex-wrap gap-2">
                                    {msg.structured.followUpQuestions.map((fq) => (
                                      <button
                                        key={fq}
                                        type="button"
                                        disabled={loading}
                                        onClick={() => void handleAsk(fq)}
                                        className="bc-tab min-h-[34px] rounded-full border border-[#DCEBFF] bg-white px-3.5 py-1 text-left text-xs font-medium text-[#11163F] hover:border-[#93C5FD] hover:bg-[#EAF3FF] disabled:opacity-50 dark:border-[#24326B] dark:bg-[#11163F] dark:text-[#EAF3FF]"
                                      >
                                        {fq}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

                {loading && (
                  <div
                    className="animate-view-enter relative overflow-hidden rounded-2xl border border-[#DCEBFF] bg-[#EAF3FF]/60 p-4 text-xs font-medium text-[#11163F] dark:border-[#24326B] dark:bg-[#192359]/60 dark:text-[#EAF3FF]"
                    role="status"
                  >
                    <div className="flex items-center gap-3">
                      <span className="inline-block h-1.5 w-10 animate-airflow rounded-full bg-[#2563EB] dark:bg-[#93C5FD]" />
                      <span>
                        Synthesizing AI guidance grounded in {data.location.name}&apos;s live telemetry…
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Grounding boundary note + Input Bar */}
          <div className="space-y-3 border-t border-[#EAF3FF] p-4 dark:border-[#24326B] sm:p-5">
            <div className="rounded-2xl border border-[#DCEBFF] bg-[#EAF3FF]/45 px-4 py-2.5 text-[11px] leading-relaxed text-[#68748A] dark:border-[#24326B] dark:bg-[#192359]/45 dark:text-[#C9DFFF]/75">
              AI boundary: responses are grounded in live product telemetry and never override the deterministic decision engine.
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleAsk(input);
              }}
              className="flex items-center gap-2.5"
            >
              <label htmlFor="advisor-question-input" className="sr-only">
                Ask a follow-up question
              </label>
              <input
                id="advisor-question-input"
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={`Ask a follow-up question about ${data.location.name}…`}
                maxLength={600}
                className="bc-input h-11 flex-1 rounded-full border border-[#DCEBFF] bg-[#EAF3FF]/45 px-4 text-sm text-[#11163F] placeholder:text-[#68748A] focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-[#24326B] dark:bg-[#192359] dark:text-white"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send question"
                className="bc-btn-primary group inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#11163F] px-6 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#11163F] dark:bg-[#EAF3FF] dark:text-[#11163F]"
              >
                <Send className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                <span>Send</span>
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
};
