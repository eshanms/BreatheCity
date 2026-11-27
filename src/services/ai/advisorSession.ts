import type {
  AdvisorHistoryTurn,
  AdvisorMessage,
  AdvisorStructuredResponse,
  EnvironmentalContext,
} from '../../types/advisor';
import type { DecisionResult } from '../../types/decision';
import {
  assessConversationSymptomSafety,
  buildEmergencyGuardrailResponse,
  buildNonUrgentSymptomGuardrailResponse,
  enforceSymptomSafetyOnPayload,
} from './safetyGuardrail';

export interface AdvisorSessionSnapshot {
  cityId: string;
  messages: AdvisorMessage[];
  loading: boolean;
}

export type AdvisorAskFn = (
  question: string,
  context: EnvironmentalContext,
  history: AdvisorHistoryTurn[],
  options?: { signal?: AbortSignal }
) => Promise<AdvisorStructuredResponse>;

export type AdvisorFallbackBuilder = (
  context: EnvironmentalContext,
  decision: DecisionResult,
  question?: string
) => AdvisorStructuredResponse;

/**
 * Manages AI Advisor request lifecycles safely across city switches:
 * - Associates every in-flight call with (cityId, requestSeq, AbortController)
 * - Cancels pending requests via AbortController when city changes or session disposes
 * - Discards stale resolved/rejected results from superseded cities or requests
 * - Prevents duplicate concurrent submissions while a request for the active city is running
 */
export class AdvisorSessionController {
  private cityId: string;
  private messages: AdvisorMessage[] = [];
  private loading = false;
  private requestSeq = 0;
  private activeController: AbortController | null = null;
  private readonly askFn: AdvisorAskFn;
  private readonly buildFallback: AdvisorFallbackBuilder;
  private readonly listeners = new Set<(snapshot: AdvisorSessionSnapshot) => void>();

  constructor(
    initialCityId: string,
    askFn: AdvisorAskFn,
    buildFallback: AdvisorFallbackBuilder
  ) {
    this.cityId = initialCityId;
    this.askFn = askFn;
    this.buildFallback = buildFallback;
  }

  getSnapshot(): AdvisorSessionSnapshot {
    return {
      cityId: this.cityId,
      messages: this.messages,
      loading: this.loading,
    };
  }

  subscribe(listener: (snapshot: AdvisorSessionSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  /**
   * Invalidates and aborts any pending request and resets conversation for the new city.
   */
  switchCity(nextCityId: string): void {
    if (nextCityId === this.cityId) return;
    this.requestSeq += 1;
    this.cityId = nextCityId;
    if (this.activeController) {
      this.activeController.abort();
      this.activeController = null;
    }
    this.messages = [];
    this.loading = false;
    this.emit();
  }

  dispose(): void {
    this.requestSeq += 1;
    if (this.activeController) {
      this.activeController.abort();
      this.activeController = null;
    }
    this.loading = false;
    this.listeners.clear();
  }

  async ask(
    questionText: string,
    context: EnvironmentalContext,
    decision: DecisionResult,
    retryMessageId?: string
  ): Promise<void> {
    const trimmed = questionText.trim();
    if (!trimmed || this.loading) return;

    const requestCityId = this.cityId;
    const requestId = ++this.requestSeq;
    const controller = new AbortController();
    this.activeController = controller;

    const historySource = retryMessageId
      ? this.messages.filter((m) => m.id !== retryMessageId)
      : this.messages;

    const allSessionTurns: AdvisorHistoryTurn[] = historySource
      .filter((m) => m.sourceType !== 'deterministic-fallback' && !m.isError)
      .map((m) => ({
        role: m.role,
        content: m.structured?.recommendation ?? m.content,
      }));
    const historyTurns = allSessionTurns.slice(-6);

    if (retryMessageId) {
      this.messages = this.messages.filter((m) => m.id !== retryMessageId);
    } else {
      const userMsg: AdvisorMessage = {
        id: `u-${Date.now()}-${requestId}`,
        role: 'user',
        content: trimmed,
        timestampIso: new Date().toISOString(),
      };
      this.messages = [...this.messages, userMsg];
    }

    this.loading = true;
    this.emit();

    const safety = assessConversationSymptomSafety(trimmed, allSessionTurns);
    if (safety.severity === 'urgent_emergency') {
      const emergencyResponse = buildEmergencyGuardrailResponse(context);
      const guardrailMsg: AdvisorMessage = {
        id: `g-${Date.now()}-${requestId}`,
        role: 'assistant',
        content: emergencyResponse.recommendation,
        structured: emergencyResponse,
        sourceType: 'deterministic-guardrail',
        isError: false,
        timestampIso: new Date().toISOString(),
      };
      this.messages = [...this.messages, guardrailMsg];
      this.loading = false;
      if (this.activeController === controller) {
        this.activeController = null;
      }
      this.emit();
      return;
    }

    const isStale = () =>
      controller.signal.aborted ||
      this.requestSeq !== requestId ||
      this.cityId !== requestCityId;

    try {
      const rawResponse = await this.askFn(trimmed, context, historyTurns, {
        signal: controller.signal,
      });

      if (isStale()) return;

      let finalResponse = rawResponse;
      if (rawResponse.sourceType !== 'deterministic-guardrail') {
        const checked = enforceSymptomSafetyOnPayload(
          safety,
          {
            recommendation: rawResponse.recommendation,
            why: rawResponse.why,
            whatYouCanDo: rawResponse.whatYouCanDo,
            betterTiming: rawResponse.betterTiming,
            cautionFactors: rawResponse.cautionFactors,
            groundingNote: rawResponse.groundingNote,
            followUpQuestions: rawResponse.followUpQuestions,
          },
          context,
          decision
        );
        if (checked.overridden) {
          finalResponse = {
            ...checked.payload,
            isAiGenerated: false,
            sourceType: 'deterministic-guardrail',
            safetyLevel: checked.safetyLevel,
          };
        } else if (safety.severity !== 'none') {
          finalResponse = {
            ...rawResponse,
            safetyLevel: checked.safetyLevel,
          };
        }
      }

      const resolvedSource = finalResponse.sourceType ?? 'gemini-ai';
      const assistantMsg: AdvisorMessage = {
        id: `a-${Date.now()}-${requestId}`,
        role: 'assistant',
        content: finalResponse.recommendation,
        structured: finalResponse,
        sourceType: resolvedSource,
        isError: false,
        timestampIso: new Date().toISOString(),
      };
      this.messages = [...this.messages, assistantMsg];
    } catch (err) {
      if (isStale()) return;

      const errorText =
        err instanceof Error
          ? err.message
          : 'Live AI model is temporarily unavailable.';
      let degraded = this.buildFallback(context, decision, trimmed);
      if (safety.severity === 'non_urgent_symptom' && degraded.sourceType !== 'deterministic-guardrail') {
        degraded = buildNonUrgentSymptomGuardrailResponse(context, decision);
      }
      const fallbackSource =
        degraded.sourceType === 'deterministic-guardrail'
          ? 'deterministic-guardrail'
          : 'deterministic-fallback';
      const errMsg: AdvisorMessage = {
        id: `e-${Date.now()}-${requestId}`,
        role: 'assistant',
        content: errorText,
        structured: degraded,
        sourceType: fallbackSource,
        timestampIso: new Date().toISOString(),
        isError: fallbackSource !== 'deterministic-guardrail',
        failedQuestion: fallbackSource === 'deterministic-guardrail' ? undefined : trimmed,
      };
      this.messages = [...this.messages, errMsg];
    } finally {
      if (this.requestSeq === requestId && this.cityId === requestCityId) {
        this.loading = false;
        if (this.activeController === controller) {
          this.activeController = null;
        }
        this.emit();
      }
    }
  }
}
