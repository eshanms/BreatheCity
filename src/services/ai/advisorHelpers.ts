export interface AdvisorPayload {
  recommendation: string;
  why: string;
  whatYouCanDo: string[];
  betterTiming: string;
  cautionFactors: string[];
  groundingNote: string;
  followUpQuestions: string[];
}

export function sanitizeScalar(val: unknown): string | number | boolean | null {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') return val.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 300);
  return null;
}

/**
 * Bounds and sanitizes client-supplied EnvironmentalContext before embedding into the Gemini prompt
 * (max depth 3, 20 keys/object, 12 items/array, alphanumeric keys, 300-char scalar strings)
 * to prevent oversized payloads and prompt-delimiter pollution.
 */
export function sanitizeEnvironmentalContext(raw: Record<string, unknown>): Record<string, unknown> {
  const cleanObject = (obj: unknown, depth = 0): unknown => {
    if (depth > 3) return null;
    if (Array.isArray(obj)) {
      return obj.slice(0, 12).map((item) => cleanObject(item, depth + 1));
    }
    if (obj && typeof obj === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(obj as Record<string, unknown>).slice(0, 20)) {
        const cleanKey = k.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 48);
        if (!cleanKey) continue;
        out[cleanKey] = cleanObject(v, depth + 1);
      }
      return out;
    }
    return sanitizeScalar(obj);
  };

  return (cleanObject(raw, 0) as Record<string, unknown>) ?? {};
}

/**
 * Parses model JSON output into an AdvisorPayload after stripping markdown code fences.
 * Supports legacy alias keys (summary, bestTimeNote, recommendedAction) and rejects payloads
 * missing a non-empty `recommendation`.
 */
export function parseAdvisorJson(rawText: string): AdvisorPayload | null {
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  if (!cleaned) return null;

  try {
    const parsed = JSON.parse(cleaned) as Record<string, unknown>;
    const recommendation =
      typeof parsed.recommendation === 'string' && parsed.recommendation.trim()
        ? parsed.recommendation.trim()
        : typeof parsed.summary === 'string' && parsed.summary.trim()
          ? parsed.summary.trim()
          : '';
    const why = typeof parsed.why === 'string' ? parsed.why.trim() : '';
    const betterTiming =
      typeof parsed.betterTiming === 'string'
        ? parsed.betterTiming.trim()
        : typeof parsed.bestTimeNote === 'string'
          ? parsed.bestTimeNote.trim()
          : '';
    const groundingNote =
      typeof parsed.groundingNote === 'string' ? parsed.groundingNote.trim() : '';

    const whatYouCanDo = Array.isArray(parsed.whatYouCanDo)
      ? parsed.whatYouCanDo.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 5)
      : typeof parsed.recommendedAction === 'string' && parsed.recommendedAction.trim()
        ? [parsed.recommendedAction.trim()]
        : [];

    const cautionFactors = Array.isArray(parsed.cautionFactors)
      ? parsed.cautionFactors.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 4)
      : [];

    const followUpQuestions = Array.isArray(parsed.followUpQuestions)
      ? parsed.followUpQuestions.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 3)
      : [];

    if (!recommendation) return null;

    return {
      recommendation,
      why: why || recommendation,
      whatYouCanDo,
      betterTiming: betterTiming || 'Check the Forecast tab for upcoming hourly windows.',
      cautionFactors,
      groundingNote: groundingNote || 'Grounded in supplied environmental data.',
      followUpQuestions,
    };
  } catch {
    return null;
  }
}

/**
 * Maps Gemini SDK / HTTP errors to user-safe messages, HTTP statuses, and retryability flags.
 * Redacts any leaked `AIza...` key fragments from `internalDetail` before logging.
 */
export function classifyGeminiError(err: unknown): {
  retryable: boolean;
  httpStatus: number;
  code: string;
  userMessage: string;
  internalDetail: string;
} {
  const errObj = err as { status?: number; code?: number | string; message?: string } | null;
  const rawMsg = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  const safeDetail = rawMsg.replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED]').slice(0, 300);
  const lower = safeDetail.toLowerCase();
  const status = typeof errObj?.status === 'number' ? errObj.status : 0;

  if (lower.includes('timeout') || lower.includes('aborted')) {
    return {
      retryable: false,
      httpStatus: 504,
      code: 'AI_TIMEOUT',
      userMessage: 'The AI Advisor took too long to respond. Deterministic guidance remains active below.',
      internalDetail: safeDetail,
    };
  }
  if (status === 401 || status === 403 || lower.includes('permission_denied') || lower.includes('api_key_invalid')) {
    return {
      retryable: false,
      httpStatus: 503,
      code: 'AI_AUTH_ERROR',
      userMessage: 'Gemini AI Advisor credentials need verification in Settings > Secrets. Deterministic guidance remains active.',
      internalDetail: safeDetail,
    };
  }
  if (status === 429 || lower.includes('resource_exhausted') || lower.includes('quota') || lower.includes('rate limit')) {
    return {
      retryable: false,
      httpStatus: 429,
      code: 'AI_RATE_LIMITED',
      userMessage: 'AI Advisor request capacity is temporarily limited. Please wait a moment and retry.',
      internalDetail: safeDetail,
    };
  }
  if (status === 503 || status === 500 || lower.includes('high demand') || lower.includes('unavailable') || lower.includes('overloaded')) {
    return {
      retryable: true,
      httpStatus: 503,
      code: 'AI_CAPACITY_UNAVAILABLE',
      userMessage: 'The Gemini model is experiencing temporary high demand. Please retry in a few seconds; deterministic guidance remains active.',
      internalDetail: safeDetail,
    };
  }
  if (status === 404 || lower.includes('not_found') || lower.includes('not found')) {
    return {
      retryable: false,
      httpStatus: 502,
      code: 'AI_MODEL_NOT_FOUND',
      userMessage: 'Configured AI model is currently unavailable. Deterministic guidance remains active.',
      internalDetail: safeDetail,
    };
  }
  if (status === 400) {
    return {
      retryable: false,
      httpStatus: 400,
      code: 'AI_BAD_REQUEST',
      userMessage: 'Unable to process this request format. Please rephrase your question.',
      internalDetail: safeDetail,
    };
  }

  return {
    retryable: true,
    httpStatus: 502,
    code: 'AI_UPSTREAM_ERROR',
    userMessage: 'Unable to reach Gemini advisor service right now. Deterministic guidance remains available.',
    internalDetail: safeDetail,
  };
}
