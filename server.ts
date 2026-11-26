import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  classifyGeminiError,
  parseAdvisorJson,
  sanitizeEnvironmentalContext,
  type AdvisorPayload,
} from './src/services/ai/advisorHelpers.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function getConfiguredGeminiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return key;
}

const ADVISOR_SYSTEM_INSTRUCTION = `You are BreatheCity Advisor, an urban air-quality intelligence assistant.
Rules you MUST obey without exception:
1. Ground every numeric statement strictly in the provided JSON EnvironmentalContext.
2. NEVER invent, estimate, or extrapolate AQI values, pollutant concentrations, monitoring station names, timestamps, or forecasts that are not present in the context.
3. Clearly distinguish regional modeled data (e.g. Open-Meteo / Copernicus CAMS) from ground monitoring-station measurements whenever referencing data accuracy.
4. Keep advice practical, calm, concise, and actionable for everyday urban decisions (commuting, outdoor exercise, school, indoor ventilation).
5. Do NOT make medical diagnoses or unsupported clinical claims.
6. If any pollutant or forecast field is null, explicitly state that it is unavailable rather than treating it as zero.
7. Align your guidance with the deterministic decision engine outcome provided in context.decision.outcome (GO, CAUTION, MODIFY, or POSTPONE).`;

const ADVISOR_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    recommendation: {
      type: Type.STRING,
      description: 'Direct 1-2 sentence answer to the user question.',
    },
    why: {
      type: Type.STRING,
      description: 'Explanation referencing exact AQI, dominant pollutant, weather, and decision engine factors from the context.',
    },
    whatYouCanDo: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '2 to 3 concise, practical everyday actions.',
    },
    betterTiming: {
      type: Type.STRING,
      description: 'Safer or cleaner timing window based strictly on context.forecast, or note if conditions stay elevated.',
    },
    cautionFactors: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Up to 3 brief grounded factors such as wind speed, freshness, or sensitive groups.',
    },
    groundingNote: {
      type: Type.STRING,
      description: 'One short sentence citing data source type (modeled vs station) and reading timestamp.',
    },
    followUpQuestions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '2 short contextual follow-up questions the user might ask next.',
    },
  },
  required: [
    'recommendation',
    'why',
    'whatYouCanDo',
    'betterTiming',
    'cautionFactors',
    'groundingNote',
    'followUpQuestions',
  ],
};

const ADVISOR_REQUEST_TIMEOUT_MS = 10000;

type GeminiAttemptResult =
  | { ok: true; data: AdvisorPayload }
  | {
      ok: false;
      retryable: boolean;
      httpStatus: number;
      code: string;
      userMessage: string;
      internalDetail: string;
    };

function sleepWithJitter(baseMs = 650): Promise<void> {
  const jitterMs = Math.floor(Math.random() * 350);
  return new Promise((resolve) => setTimeout(resolve, baseMs + jitterMs));
}

async function callGeminiOnce(
  ai: GoogleGenAI,
  modelName: string,
  prompt: string
): Promise<GeminiAttemptResult> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const thinkingLevel = modelName.includes('lite') ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW;
  try {
    const responsePromise = ai.models.generateContent({
      model: modelName,
      contents: prompt,
      config: {
        systemInstruction: ADVISOR_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: ADVISOR_RESPONSE_SCHEMA,
        thinkingConfig: { thinkingLevel },
      },
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(
        () => reject(new Error('Gemini request timeout exceeded')),
        ADVISOR_REQUEST_TIMEOUT_MS
      );
    });

    const response = await Promise.race([responsePromise, timeoutPromise]);
    const parsed = parseAdvisorJson((response.text ?? '').trim());
    if (!parsed) {
      return {
        ok: false,
        retryable: true,
        httpStatus: 502,
        code: 'EMPTY_AI_RESPONSE',
        userMessage: 'The AI model returned an incomplete response. Please try again.',
        internalDetail: 'Empty or unparseable JSON response',
      };
    }
    return { ok: true, data: parsed };
  } catch (err) {
    const classified = classifyGeminiError(err);
    return {
      ok: false,
      retryable: classified.retryable,
      httpStatus: classified.httpStatus,
      code: classified.code,
      userMessage: classified.userMessage,
      internalDetail: classified.internalDetail,
    };
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const apiKey = getConfiguredGeminiKey();
    res.json({
      ok: true,
      aiConfigured: apiKey !== null,
    });
  });

  app.post('/api/advisor', async (req: Request, res: Response) => {
    try {
      const apiKey = getConfiguredGeminiKey();
      if (!apiKey) {
        res.status(503).json({
          error: 'Gemini AI Advisor is not configured with a server API key yet.',
          code: 'AI_UNAVAILABLE',
          isAiGenerated: false,
        });
        return;
      }

      const body = req.body as { question?: unknown; context?: unknown; history?: unknown } | undefined;
      const question = typeof body?.question === 'string' ? body.question.trim() : '';
      const rawContext = body?.context;

      if (!question || question.length > 600) {
        res.status(400).json({
          error: 'Please enter a concise question between 1 and 600 characters.',
          code: 'INVALID_QUESTION',
          isAiGenerated: false,
        });
        return;
      }

      if (!rawContext || typeof rawContext !== 'object' || Array.isArray(rawContext)) {
        res.status(400).json({
          error: 'Environmental context is required so recommendations stay grounded in live data.',
          code: 'MISSING_CONTEXT',
          isAiGenerated: false,
        });
        return;
      }

      const sanitizedContext = sanitizeEnvironmentalContext(rawContext as Record<string, unknown>);
      const rawHistory = Array.isArray(body?.history) ? body.history : [];
      const recentHistory = rawHistory
        .filter(
          (h): h is { role: 'user' | 'assistant'; content: string } =>
            Boolean(h) &&
            typeof h === 'object' &&
            (h.role === 'user' || h.role === 'assistant') &&
            typeof h.content === 'string' &&
            h.content.trim().length > 0
        )
        .slice(-4)
        .map((h) => `${h.role === 'user' ? 'User' : 'Advisor'}: ${h.content.trim().slice(0, 400)}`);

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const historySection =
        recentHistory.length > 0 ? `\nRecent conversation:\n${recentHistory.join('\n')}\n` : '';
      const prompt = `User question: ${question}${historySection}\nGrounded EnvironmentalContext:\n${JSON.stringify(sanitizedContext, null, 2)}`;

      // Verified responsive text/JSON models ordered by low latency and availability
      const candidateModels = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.6-flash'];
      let lastErrorStatus = 502;
      let lastErrorCode = 'AI_UPSTREAM_ERROR';
      let lastErrorMessage = 'Unable to reach Gemini advisor service right now.';
      let sawRetryableFailure = false;

      const devLog = (entry: Record<string, unknown>) => {
        if (isProduction) return;
        console.info('[BreatheCity Advisor]', JSON.stringify(entry));
      };

      devLog({
        event: 'request_received',
        questionLength: question.length,
        location: (sanitizedContext.location as { name?: unknown } | undefined)?.name ?? null,
        historyCount: recentHistory.length,
      });

      for (const modelName of candidateModels) {
        const modelStart = Date.now();
        const attemptResult = await callGeminiOnce(ai, modelName, prompt);
        const elapsedMs = Date.now() - modelStart;

        if (attemptResult.ok) {
          devLog({
            event: 'model_success',
            model: modelName,
            elapsedMs,
          });
          res.json({
            ...attemptResult.data,
            modelUsed: modelName,
            isAiGenerated: true,
          });
          return;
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

        // Do not fail over across models on client/auth errors
        if (attemptResult.code === 'AI_AUTH_ERROR' || attemptResult.code === 'AI_BAD_REQUEST') {
          break;
        }
      }

      // One calm jittered retry on the fastest model if all pools hit transient capacity spikes
      if (sawRetryableFailure) {
        await sleepWithJitter(700);
        const retryStart = Date.now();
        const retryResult = await callGeminiOnce(ai, 'gemini-3.5-flash-lite', prompt);
        if (retryResult.ok) {
          devLog({
            event: 'model_retry_success',
            model: 'gemini-3.5-flash-lite',
            elapsedMs: Date.now() - retryStart,
          });
          res.json({
            ...retryResult.data,
            modelUsed: 'gemini-3.5-flash-lite',
            isAiGenerated: true,
          });
          return;
        }
        lastErrorStatus = retryResult.httpStatus;
        lastErrorCode = retryResult.code;
        lastErrorMessage = retryResult.userMessage;
      }

      devLog({
        event: 'all_models_failed',
        httpStatus: lastErrorStatus,
        code: lastErrorCode,
      });

      res.status(lastErrorStatus).json({
        error: lastErrorMessage,
        code: lastErrorCode,
        isAiGenerated: false,
      });
    } catch (unexpectedErr) {
      const classified = classifyGeminiError(unexpectedErr);
      res.status(500).json({
        error: 'Unexpected error while processing advisor request. Deterministic guidance remains available.',
        code: classified.code,
        isAiGenerated: false,
      });
    }
  });

  app.use((err: { status?: number; type?: string }, req: Request, res: Response, next: (e?: unknown) => void) => {
    if (err && (err.type === 'entity.parse.failed' || err instanceof SyntaxError)) {
      res.status(400).json({
        error: 'Malformed JSON request body.',
        code: 'BAD_JSON',
        isAiGenerated: false,
      });
      return;
    }
    if (err && err.type === 'entity.too.large') {
      res.status(413).json({
        error: 'Request payload exceeds maximum allowed size.',
        code: 'PAYLOAD_TOO_LARGE',
        isAiGenerated: false,
      });
      return;
    }
    if (req.path.startsWith('/api/')) {
      res.status(err?.status || 500).json({
        error: 'API request failed.',
        code: 'API_ERROR',
        isAiGenerated: false,
      });
      return;
    }
    next(err);
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BreatheCity server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BreatheCity server:', err);
  process.exit(1);
});
