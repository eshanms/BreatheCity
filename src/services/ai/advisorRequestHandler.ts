import type { AdvisorHistoryTurn, EnvironmentalContext } from '../../types/advisor.ts';
import {
  classifyGeminiError,
  sanitizeEnvironmentalContext,
  type AdvisorPayload,
} from './advisorHelpers.ts';
import { InMemoryRateLimiter } from './rateLimiter.ts';
import {
  assessConversationSymptomSafety,
  buildEmergencyGuardrailResponse,
  enforceSymptomSafetyOnPayload,
} from './safetyGuardrail.ts';

export const ADVISOR_ATTEMPT_TIMEOUT_MS = 7500;
export const ADVISOR_TOTAL_BUDGET_MS = 22000;
export const MIN_REMAINING_FOR_ATTEMPT_MS = 2500;
export const MIN_REMAINING_FOR_RETRY_MS = 6000;
export const MAX_NORMAL_QUESTION_LENGTH = 600;
export const MAX_SAFETY_INSPECTION_LENGTH = 4000;
export const CANDIDATE_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.6-flash',
] as const;

export type GeminiAttemptResult =
  | { ok: true; data: AdvisorPayload }
  | {
      ok: false;
      retryable: boolean;
      httpStatus: number;
      code: string;
      userMessage: string;
      internalDetail: string;
    };

export interface AdvisorRequestHandlerDeps {
  getApiKey: () => string | null;
  rateLimiter: InMemoryRateLimiter;
  callModel: (
    apiKey: string,
    modelName: string,
    prompt: string,
    timeoutMs: number,
    signal?: AbortSignal
  ) => Promise<GeminiAttemptResult>;
  sleep?: (ms: number, signal?: AbortSignal) => Promise<boolean>;
  log?: (entry: Record<string, unknown>) => void;
}

export interface AdvisorHandlerInput {
  body: unknown;
  clientIp: string;
  signal?: AbortSignal;
  isAborted?: () => boolean;
}

export interface AdvisorHandlerResult {
  status: number;
  headers?: Record<string, string>;
  body: Record<string, unknown>;
}

function defaultSleepWithJitter(baseMs = 500, signal?: AbortSignal): Promise<boolean> {
  if (signal?.aborted) return Promise.resolve(false);
  const jitterMs = Math.floor(Math.random() * 250);
  return new Promise((resolve) => {
    const onAbort = () => {
      clearTimeout(timer);
      resolve(false);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve(true);
    }, baseMs + jitterMs);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function sanitizeHistoryTurns(rawHistory: unknown): AdvisorHistoryTurn[] {
  if (!Array.isArray(rawHistory)) return [];
  return rawHistory
    .filter(
      (h): h is { role: 'user' | 'assistant'; content: string } =>
        Boolean(h) &&
        typeof h === 'object' &&
        (h.role === 'user' || h.role === 'assistant') &&
        typeof h.content === 'string' &&
        h.content.trim().length > 0
    )
    .slice(-12)
    .map((h) => ({
      role: h.role,
      content: h.content.trim().slice(0, MAX_SAFETY_INSPECTION_LENGTH),
    }));
}

/**
 * Pure request processor for /api/advisor.
 * Enforces deterministic emergency symptom classification BEFORE ordinary question-length rejection,
 * API key checks, and per-client rate limiting, while preserving size/sanitization/rate limits
 * for standard AI requests.
 */
export async function processAdvisorRequest(
  input: AdvisorHandlerInput,
  deps: AdvisorRequestHandlerDeps
): Promise<AdvisorHandlerResult | null> {
  const sleepFn = deps.sleep ?? defaultSleepWithJitter;
  const devLog = deps.log ?? (() => undefined);
  const aborted = () => Boolean(input.signal?.aborted || input.isAborted?.());

  try {
    const body = input.body as { question?: unknown; context?: unknown; history?: unknown } | undefined;
    const question = typeof body?.question === 'string' ? body.question.trim() : '';
    const rawContext = body?.context;

    if (!question) {
      return {
        status: 400,
        body: {
          error: 'Please enter a concise question between 1 and 600 characters.',
          code: 'INVALID_QUESTION',
          isAiGenerated: false,
        },
      };
    }

    const hasValidContextObject =
      Boolean(rawContext) && typeof rawContext === 'object' && !Array.isArray(rawContext);
    const sanitizedContext = hasValidContextObject
      ? sanitizeEnvironmentalContext(rawContext as Record<string, unknown>)
      : {};
    const typedContext = sanitizedContext as unknown as EnvironmentalContext;

    const fullSafeHistory = sanitizeHistoryTurns(body?.history);
    const safetyAssessment = assessConversationSymptomSafety(
      question.slice(0, MAX_SAFETY_INSPECTION_LENGTH),
      fullSafeHistory
    );

    // Deterministic emergency medical guardrail runs BEFORE length limits, API key checks, and rate limiting
    if (safetyAssessment.severity === 'urgent_emergency') {
      return {
        status: 200,
        body: { ...buildEmergencyGuardrailResponse(typedContext) },
      };
    }

    if (question.length > MAX_NORMAL_QUESTION_LENGTH) {
      return {
        status: 400,
        body: {
          error: 'Please enter a concise question between 1 and 600 characters.',
          code: 'INVALID_QUESTION',
          isAiGenerated: false,
        },
      };
    }

    if (!hasValidContextObject) {
      return {
        status: 400,
        body: {
          error: 'Environmental context is required so recommendations stay grounded in live data.',
          code: 'MISSING_CONTEXT',
          isAiGenerated: false,
        },
      };
    }

    const apiKey = deps.getApiKey();
    if (!apiKey) {
      return {
        status: 503,
        body: {
          error: 'Gemini AI Advisor is not configured with a server API key yet.',
          code: 'AI_UNAVAILABLE',
          isAiGenerated: false,
        },
      };
    }

    // Enforce per-client rate limit after structural validation & emergency precedence
    const rateDecision = deps.rateLimiter.consume(input.clientIp);
    if (!rateDecision.allowed) {
      return {
        status: 429,
        headers: { 'Retry-After': String(rateDecision.retryAfterSeconds) },
        body: {
          error: `Too many AI Advisor requests. Please wait ${rateDecision.retryAfterSeconds} seconds or use the deterministic guidance shown below.`,
          code: 'RATE_LIMITED',
          retryAfterSeconds: rateDecision.retryAfterSeconds,
          isAiGenerated: false,
        },
      };
    }

    const recentHistory = fullSafeHistory
      .slice(-6)
      .map((h) => `${h.role === 'user' ? 'User' : 'Advisor'}: ${h.content.slice(0, 400)}`);

    const historySection =
      recentHistory.length > 0 ? `\nRecent conversation:\n${recentHistory.join('\n')}\n` : '';
    const symptomSafetyDirective =
      safetyAssessment.severity === 'non_urgent_symptom'
        ? '\nMANDATORY SYMPTOM SAFETY DIRECTIVE: The user may be experiencing physical irritation/symptoms. You MUST recommend stopping or pausing outdoor exposure, moving to cleaner indoor air if possible, avoiding strenuous exertion, and consulting an appropriate clinician if symptoms persist or worsen. Never diagnose, prescribe/adjust medications, or clear outdoor exercise.\n'
        : '';
    const prompt = `User question: ${question}${historySection}${symptomSafetyDirective}\nGrounded EnvironmentalContext:\n${JSON.stringify(sanitizedContext, null, 2)}`;

    // Stay within the 22s server budget (below the 28s client timeout) and skip attempts with too little time left to succeed
    const deadlineMs = Date.now() + ADVISOR_TOTAL_BUDGET_MS;
    let lastErrorStatus = 502;
    let lastErrorCode = 'AI_UPSTREAM_ERROR';
    let lastErrorMessage = 'Unable to reach Gemini advisor service right now.';
    let sawRetryableFailure = false;

    devLog({
      event: 'request_received',
      questionLength: question.length,
      location: (sanitizedContext.location as { name?: unknown } | undefined)?.name ?? null,
      historyCount: recentHistory.length,
    });

    for (const modelName of CANDIDATE_MODELS) {
      // Return null on client disconnect so Express avoids writing to a closed socket
      if (aborted()) return null;
      const remainingMs = deadlineMs - Date.now();
      if (remainingMs < MIN_REMAINING_FOR_ATTEMPT_MS) break;

      const attemptTimeoutMs = Math.min(ADVISOR_ATTEMPT_TIMEOUT_MS, remainingMs);
      const modelStart = Date.now();
      const attemptResult = await deps.callModel(
        apiKey,
        modelName,
        prompt,
        attemptTimeoutMs,
        input.signal
      );
      const elapsedMs = Date.now() - modelStart;

      if (aborted()) return null;

      if (attemptResult.ok) {
        const guarded = enforceSymptomSafetyOnPayload(
          safetyAssessment,
          attemptResult.data,
          typedContext,
          typedContext.decision
        );
        devLog({
          event: 'model_success',
          model: modelName,
          elapsedMs,
          safetyOverridden: guarded.overridden,
        });
        return {
          status: 200,
          body: {
            ...guarded.payload,
            modelUsed: guarded.overridden ? undefined : modelName,
            isAiGenerated: !guarded.overridden,
            sourceType: guarded.overridden ? 'deterministic-guardrail' : 'gemini-ai',
            safetyLevel: guarded.safetyLevel,
          },
        };
      }

      lastErrorStatus = attemptResult.httpStatus;
      lastErrorCode = attemptResult.code;
      lastErrorMessage = attemptResult.userMessage;
      if (attemptResult.retryable) {
        sawRetryableFailure = true;
      }

      devLog({
        event: 'model_failed',
        model: modelName,
        elapsedMs,
        httpStatus: attemptResult.httpStatus,
        code: attemptResult.code,
      });

      // Fail fast on non-retryable auth/request/abort errors instead of cycling through fallback models
      if (
        attemptResult.code === 'AI_AUTH_ERROR' ||
        attemptResult.code === 'AI_BAD_REQUEST' ||
        attemptResult.code === 'REQUEST_ABORTED'
      ) {
        break;
      }
    }

    // Perform at most one jittered retry on the fastest model when a transient failure leaves enough budget
    const remainingForRetryMs = deadlineMs - Date.now();
    if (
      sawRetryableFailure &&
      !aborted() &&
      remainingForRetryMs >= MIN_REMAINING_FOR_RETRY_MS
    ) {
      const sleepCompleted = await sleepFn(500, input.signal);
      const retryBudgetMs = deadlineMs - Date.now();
      if (
        sleepCompleted &&
        !aborted() &&
        retryBudgetMs >= MIN_REMAINING_FOR_ATTEMPT_MS
      ) {
        const retryStart = Date.now();
        const retryResult = await deps.callModel(
          apiKey,
          'gemini-3.5-flash-lite',
          prompt,
          Math.min(ADVISOR_ATTEMPT_TIMEOUT_MS, retryBudgetMs),
          input.signal
        );
        if (retryResult.ok) {
          if (aborted()) return null;
          const guarded = enforceSymptomSafetyOnPayload(
            safetyAssessment,
            retryResult.data,
            typedContext,
            typedContext.decision
          );
          devLog({
            event: 'model_retry_success',
            model: 'gemini-3.5-flash-lite',
            elapsedMs: Date.now() - retryStart,
            safetyOverridden: guarded.overridden,
          });
          return {
            status: 200,
            body: {
              ...guarded.payload,
              modelUsed: guarded.overridden ? undefined : 'gemini-3.5-flash-lite',
              isAiGenerated: !guarded.overridden,
              sourceType: guarded.overridden ? 'deterministic-guardrail' : 'gemini-ai',
              safetyLevel: guarded.safetyLevel,
            },
          };
        }
        lastErrorStatus = retryResult.httpStatus;
        lastErrorCode = retryResult.code;
        lastErrorMessage = retryResult.userMessage;
      }
    }

    if (aborted()) return null;

    devLog({
      event: 'all_models_failed',
      httpStatus: lastErrorStatus,
      code: lastErrorCode,
    });

    return {
      status: lastErrorStatus,
      body: {
        error: lastErrorMessage,
        code: lastErrorCode,
        isAiGenerated: false,
      },
    };
  } catch (unexpectedErr) {
    if (aborted()) return null;
    const classified = classifyGeminiError(unexpectedErr);
    return {
      status: 500,
      body: {
        error: 'Unexpected error while processing advisor request. Deterministic guidance remains available.',
        code: classified.code,
        isAiGenerated: false,
      },
    };
  }
}
