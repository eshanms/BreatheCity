import type {
  AdvisorHistoryTurn,
  AdvisorStructuredResponse,
  EnvironmentalContext,
} from '../../types/advisor';
import {
  assessConversationSymptomSafety,
  buildEmergencyGuardrailResponse,
} from './safetyGuardrail';

export class AdvisorApiError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = 'AdvisorApiError';
    this.status = status;
    this.code = code;
  }
}

function normalizeStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
}

/**
 * Sends a grounded air-quality question to `/api/advisor` and validates the structured reply.
 * Urgent medical symptoms are intercepted client-side before any network call so emergency
 * guidance works offline; non-guardrail server replies require `isAiGenerated === true`.
 */
export async function askAirQualityAdvisor(
  question: string,
  context: EnvironmentalContext,
  history: AdvisorHistoryTurn[] = [],
  options?: { signal?: AbortSignal }
): Promise<AdvisorStructuredResponse> {
  const externalSignal = options?.signal;
  if (externalSignal?.aborted) {
    throw new AdvisorApiError('Advisor request was cancelled.', 499, 'REQUEST_ABORTED');
  }

  // Deterministic urgent medical safety guardrail works offline and independent of Gemini
  const safety = assessConversationSymptomSafety(question, history);
  if (safety.severity === 'urgent_emergency') {
    return buildEmergencyGuardrailResponse(context);
  }

  const controller = new AbortController();
  let timedOut = false;
  // Coordinated above the 22s server retry/failover budget so legitimate failovers can complete cleanly
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, 28000);

  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const res = await fetch('/api/advisor', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, context, history }),
      signal: controller.signal,
    });

    const payload = (await res.json().catch(() => null)) as
      | (Partial<AdvisorStructuredResponse> & { error?: string; code?: string })
      | null;

    if (!res.ok) {
      throw new AdvisorApiError(
        payload?.error || `Advisor service returned status ${res.status}`,
        res.status,
        payload?.code || 'ADVISOR_ERROR'
      );
    }

    const isGuardrail = payload?.sourceType === 'deterministic-guardrail';

    if (
      !payload ||
      (!isGuardrail && payload.isAiGenerated !== true) ||
      typeof payload.recommendation !== 'string' ||
      !payload.recommendation.trim()
    ) {
      throw new AdvisorApiError(
        'Invalid or non-AI response format from advisor service.',
        502,
        'MALFORMED_RESPONSE'
      );
    }

    return {
      recommendation: payload.recommendation.trim(),
      why:
        typeof payload.why === 'string' && payload.why.trim()
          ? payload.why.trim()
          : payload.recommendation.trim(),
      whatYouCanDo: normalizeStringArray(payload.whatYouCanDo),
      betterTiming:
        typeof payload.betterTiming === 'string' && payload.betterTiming.trim()
          ? payload.betterTiming.trim()
          : 'Check the Forecast tab for upcoming cleaner hourly windows.',
      cautionFactors: normalizeStringArray(payload.cautionFactors),
      groundingNote:
        typeof payload.groundingNote === 'string' && payload.groundingNote.trim()
          ? payload.groundingNote.trim()
          : 'Grounded in live Open-Meteo environmental telemetry.',
      followUpQuestions: normalizeStringArray(payload.followUpQuestions),
      modelUsed: typeof payload.modelUsed === 'string' ? payload.modelUsed : undefined,
      isAiGenerated: isGuardrail ? false : true,
      sourceType: isGuardrail ? 'deterministic-guardrail' : 'gemini-ai',
      safetyLevel: payload.safetyLevel ?? safety.severity,
    };
  } catch (err) {
    if (err instanceof AdvisorApiError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      if (externalSignal?.aborted && !timedOut) {
        throw new AdvisorApiError('Advisor request was cancelled.', 499, 'REQUEST_ABORTED');
      }
      throw new AdvisorApiError(
        'The AI Advisor request timed out before Gemini responded.',
        504,
        'CLIENT_TIMEOUT'
      );
    }
    throw new AdvisorApiError(
      'Unable to reach the AI Advisor right now.',
      503,
      'NETWORK_ERROR'
    );
  } finally {
    clearTimeout(timeout);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}
