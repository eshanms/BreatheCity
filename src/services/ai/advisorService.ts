import type {
  AdvisorHistoryTurn,
  AdvisorStructuredResponse,
  EnvironmentalContext,
} from '../../types/advisor';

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

export async function askAirQualityAdvisor(
  question: string,
  context: EnvironmentalContext,
  history: AdvisorHistoryTurn[] = []
): Promise<AdvisorStructuredResponse> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 32000);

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

    if (
      !payload ||
      payload.isAiGenerated !== true ||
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
      isAiGenerated: true,
      sourceType: 'gemini-ai',
    };
  } catch (err) {
    if (err instanceof AdvisorApiError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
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
  }
}
