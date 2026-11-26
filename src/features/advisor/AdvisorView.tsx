import React, { useEffect, useMemo, useState } from 'react';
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
  AdvisorHistoryTurn,
  AdvisorMessage,
  AdvisorStructuredResponse,
  EnvironmentalContext,
} from '../../types/advisor';
import type { ActivityType, DecisionResult, SensitivityGroup } from '../../types/decision';
import { buildEnvironmentalContext } from '../../services/ai/contextBuilder';
import { askAirQualityAdvisor } from '../../services/ai/advisorService';

interface AdvisorViewProps {
  data: NormalizedAirQualityData;
  decision: DecisionResult;
  activity: ActivityType;
  sensitivity: SensitivityGroup;
}

const SUGGESTED_QUESTIONS: Array<{ category: string; question: string }> = [
  { category: 'Activity Timing', question: 'Can I go running right now?' },
  { category: 'Atmosphere', question: 'Why is the air quality like this today?' },
  { category: 'Outlook', question: 'Is tomorrow better for outdoor activities?' },
  { category: 'Health Context', question: 'What is PM2.5 and how does it affect me today?' },
  { category: 'Home Air', question: 'Should I keep windows open for ventilation today?' },
  { category: 'Protection', question: 'What should I do if the AQI becomes severe?' },
];

function buildDegradedFallback(
  context: EnvironmentalContext,
  decision: DecisionResult
): AdvisorStructuredResponse {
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
  const [messages, setMessages] = useState<AdvisorMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [showContext, setShowContext] = useState(false);

  useEffect(() => {
    setMessages([]);
  }, [data.location.id]);

  const context = useMemo(
    () => buildEnvironmentalContext(data, decision, activity, sensitivity),
    [data, decision, activity, sensitivity]
  );

  const handleAsk = async (questionText: string, retryMessageId?: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    const historySource = retryMessageId
      ? messages.filter((m) => m.id !== retryMessageId)
      : messages;

    const historyTurns: AdvisorHistoryTurn[] = historySource
      .filter((m) => m.sourceType !== 'deterministic-fallback' && !m.isError)
      .slice(-4)
      .map((m) => ({
        role: m.role,
        content: m.structured?.recommendation ?? m.content,
      }));

    if (retryMessageId) {
      setMessages((prev) => prev.filter((m) => m.id !== retryMessageId));
    } else {
      const userMsg: AdvisorMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: trimmed,
        timestampIso: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setInput('');
    }
    setLoading(true);

    try {
      const response = await askAirQualityAdvisor(trimmed, context, historyTurns);
      const assistantMsg: AdvisorMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: response.recommendation,
        structured: response,
        sourceType: 'gemini-ai',
        isError: false,
        timestampIso: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const errorText =
        err instanceof Error
          ? err.message
          : 'Live AI model is temporarily unavailable.';
      const degraded = buildDegradedFallback(context, decision);
      const errMsg: AdvisorMessage = {
        id: `e-${Date.now()}`,
        role: 'assistant',
        content: errorText,
        structured: degraded,
        sourceType: 'deterministic-fallback',
        timestampIso: new Date().toISOString(),
        isError: true,
        failedQuestion: trimmed,
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Open-Canvas Header */}
      <div className="flex flex-col gap-3 border-b border-slate-900/10 pb-5 dark:border-white/10 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-teal-700 dark:text-teal-300">
            Grounded Atmospheric Companion · {data.location.name}
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-4xl">
            AI Air-Quality Advisor
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
            Ask practical questions about workouts, commutes, ventilation, or tomorrow&apos;s outlook. Responses are grounded directly in {data.location.name}&apos;s live telemetry and decision engine.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowContext((v) => !v)}
          className="inline-flex min-h-[38px] items-center gap-1.5 self-start rounded-xl border border-slate-200/90 bg-white/80 px-3.5 py-2 text-xs font-medium text-slate-700 whitespace-nowrap backdrop-blur-sm transition-colors hover:bg-white dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <span>{showContext ? 'Hide Context Payload' : 'Inspect Grounding Payload'}</span>
          {showContext ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* Live Grounded Telemetry Strip */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600 dark:text-slate-300">
          <span>
            Baseline:{' '}
            <strong className="font-mono text-slate-900 dark:text-slate-100">
              {context.airQuality.standardName} {context.airQuality.aqiValue ?? 'Unavailable'}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Driver:{' '}
            <strong className="font-mono text-slate-900 dark:text-slate-100">
              {context.airQuality.dominantPollutantLabel ?? 'Unavailable'}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Verdict:{' '}
            <strong className="font-mono text-teal-700 dark:text-teal-300">
              {context.decision.outcome}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>Origin: {context.airQuality.dataType}</span>
          {context.weather.windSpeedKmh !== null && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono">
                Wind {context.weather.windSpeedKmh.toFixed(0)} km/h
              </span>
            </>
          )}
        </div>

        {showContext && (
          <pre className="max-h-64 overflow-auto rounded-2xl border border-slate-200 bg-white/90 p-4 font-mono text-[11px] leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
            {JSON.stringify(context, null, 2)}
          </pre>
        )}
      </div>

      {/* Conversation Surface */}
      <div className="overflow-hidden rounded-3xl border border-slate-200/85 bg-white/90 shadow-sm backdrop-blur-md dark:border-slate-800/85 dark:bg-slate-900/85">
        <div className="space-y-6 p-4 sm:p-6">
          {messages.length === 0 ? (
            <div className="space-y-4 py-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100">
                <Sparkles className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                <span>Ask Gemini about {data.location.name}&apos;s air quality</span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {SUGGESTED_QUESTIONS.map((item) => (
                  <button
                    key={item.question}
                    type="button"
                    onClick={() => void handleAsk(item.question)}
                    className="group flex min-h-[76px] flex-col justify-between rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 text-left transition-all hover:-translate-y-0.5 hover:border-teal-500/60 hover:bg-teal-50/40 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-teal-500/40 dark:hover:bg-teal-950/30"
                  >
                    <span className="text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                      {item.category}
                    </span>
                    <span className="mt-1 text-sm font-medium text-slate-800 group-hover:text-slate-950 dark:text-slate-200 dark:group-hover:text-white">
                      {item.question}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {messages.map((msg) => {
                const isFallback = msg.sourceType === 'deterministic-fallback' || msg.isError;
                return (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    {msg.role === 'user' ? (
                      <div className="max-w-[85%] rounded-2xl bg-slate-900 px-4 py-3 text-sm font-medium text-white dark:bg-teal-700 sm:max-w-lg">
                        {msg.content}
                      </div>
                    ) : (
                      <div className="w-full max-w-3xl space-y-4 rounded-2xl border border-slate-200/90 bg-slate-50/75 p-4 dark:border-slate-800 dark:bg-slate-950/55 sm:p-6">
                        {/* Explicit Source Banner: AI-Assisted vs Local Deterministic Fallback */}
                        {isFallback ? (
                          <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/90 p-3.5 text-xs text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/45 dark:text-amber-200">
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
                                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1 font-medium text-amber-900 transition-colors hover:bg-amber-100 disabled:opacity-50 dark:border-amber-700 dark:bg-amber-900/50 dark:text-amber-100"
                              >
                                <RefreshCw className="h-3 w-3" />
                                <span>Retry AI</span>
                              </button>
                            )}
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-3 text-xs dark:border-slate-800">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-teal-700 dark:text-teal-300">
                              <Sparkles className="h-3.5 w-3.5" />
                              <span>AI-Assisted Guidance</span>
                            </span>
                            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                              <Cpu className="h-3 w-3" />
                              <span>{msg.structured?.modelUsed ?? 'Gemini'}</span>
                            </span>
                          </div>
                        )}

                        {msg.structured && (
                          <>
                            {/* 1. Recommendation */}
                            <div>
                              <p className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
                                Recommendation
                              </p>
                              <p className="mt-1.5 font-display text-base font-semibold leading-relaxed text-slate-900 dark:text-slate-50 sm:text-lg">
                                {msg.structured.recommendation}
                              </p>
                            </div>

                            {/* 2. Why */}
                            <div className="border-t border-slate-200/80 pt-3.5 dark:border-slate-800">
                              <p className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
                                Why
                              </p>
                              <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                                {msg.structured.why}
                              </p>
                            </div>

                            {/* 3. What you can do */}
                            {msg.structured.whatYouCanDo.length > 0 && (
                              <div className="border-t border-slate-200/80 pt-3.5 dark:border-slate-800">
                                <p className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
                                  What you can do
                                </p>
                                <ul className="mt-1.5 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                                  {msg.structured.whatYouCanDo.map((action, idx) => (
                                    <li key={idx} className="leading-snug">
                                      — {action}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {/* 4. Better timing */}
                            <div className="rounded-xl border border-slate-200/80 bg-white/85 p-3.5 dark:border-slate-800 dark:bg-slate-900/75">
                              <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-300">
                                <Clock className="h-3.5 w-3.5" />
                                <span>Better timing</span>
                              </div>
                              <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
                                {msg.structured.betterTiming}
                              </p>
                            </div>

                            {/* Caution Factors & Grounding */}
                            {msg.structured.cautionFactors.length > 0 && (
                              <ul className="space-y-1 text-xs text-slate-500 dark:text-slate-400">
                                {msg.structured.cautionFactors.map((f, i) => (
                                  <li key={i}>· {f}</li>
                                ))}
                              </ul>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                              <span className="inline-flex items-center gap-1.5">
                                <ShieldCheck className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                                <span>{msg.structured.groundingNote}</span>
                              </span>
                            </div>

                            {/* Follow-Up Questions */}
                            {msg.structured.followUpQuestions.length > 0 && (
                              <div className="border-t border-slate-200/80 pt-3.5 dark:border-slate-800">
                                <p className="mb-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                  Continue exploring
                                </p>
                                <div className="flex flex-wrap gap-2">
                                  {msg.structured.followUpQuestions.map((fq) => (
                                    <button
                                      key={fq}
                                      type="button"
                                      disabled={loading}
                                      onClick={() => void handleAsk(fq)}
                                      className="min-h-[36px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-left text-xs font-medium text-slate-700 transition-colors hover:border-teal-500 hover:text-teal-800 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-teal-400 dark:hover:text-teal-200"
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
                  className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-teal-700 dark:border-slate-800 dark:bg-slate-950/50 dark:text-teal-300"
                  role="status"
                >
                  <div className="flex items-center gap-3">
                    <span className="inline-block h-1.5 w-10 animate-airflow rounded-full bg-teal-600 dark:bg-teal-400" />
                    <span>
                      Synthesizing AI guidance grounded in {data.location.name}&apos;s live telemetry…
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleAsk(input);
          }}
          className="flex items-center gap-2 border-t border-slate-200/85 bg-white/75 p-3 dark:border-slate-800 dark:bg-slate-950/40 sm:p-4"
        >
          <label htmlFor="advisor-question-input" className="sr-only">
            Ask a question about current or upcoming air quality
          </label>
          <input
            id="advisor-question-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Ask about ${data.location.name}'s air quality, workout timing, or masks…`}
            maxLength={600}
            className="h-11 flex-1 rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-teal-400"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Send question"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-teal-800 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-teal-600 dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Ask Advisor</span>
          </button>
        </form>
      </div>
    </div>
  );
};
