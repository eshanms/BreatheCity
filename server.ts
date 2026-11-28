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
} from './src/services/ai/advisorHelpers.ts';
import {
  processAdvisorRequest,
  type GeminiAttemptResult,
} from './src/services/ai/advisorRequestHandler.ts';
import { InMemoryRateLimiter, resolveClientIp } from './src/services/ai/rateLimiter.ts';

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
7. Align your guidance with the deterministic decision engine outcome provided in context.decision.outcome (GO, CAUTION, MODIFY, or POSTPONE).
8. If the user reports acute physical symptoms (chest pain/pressure, severe shortness of breath, difficulty breathing, severe wheezing, asthma flare, fainting, or acute symptoms in a child), advise stopping exertion and seeking urgent medical evaluation immediately—never clear outdoor exercise, diagnose, or prescribe/change medication. For milder exposure irritation, advise stopping outdoor exposure, moving to cleaner indoor air if possible, and consulting a clinician if symptoms persist or worsen.`;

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

// In-memory sliding-window limiter (single-process only; resets on restart)
const advisorRateLimiter = new InMemoryRateLimiter({
  windowMs: 60_000,
  maxRequests: 12,
  maxBuckets: 2000,
});

/**
 * Executes a single bounded Gemini generation call with strict schema output.
 * Races SDK generation against an attempt timeout and client disconnect signal so
 * stalled upstream requests fail cleanly without leaking timers or listeners.
 */
async function callGeminiOnce(
  ai: GoogleGenAI,
  modelName: string,
  prompt: string,
  timeoutMs: number,
  clientSignal?: AbortSignal
): Promise<GeminiAttemptResult> {
  if (clientSignal?.aborted) {
    return {
      ok: false,
      retryable: false,
      httpStatus: 499,
      code: 'REQUEST_ABORTED',
      userMessage: 'Advisor request was cancelled.',
      internalDetail: 'Client disconnected before attempt started',
    };
  }

  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  let timedOut = false;
  const attemptController = new AbortController();
  const onClientAbort = () => attemptController.abort();
  clientSignal?.addEventListener('abort', onClientAbort, { once: true });

  // Cap reasoning depth so structured JSON generation completes within the 7.5s per-attempt budget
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
        abortSignal: attemptController.signal,
      },
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => {
        timedOut = true;
        attemptController.abort();
        reject(new Error('Gemini request timeout exceeded'));
      }, timeoutMs);
    });

    const abortPromise = new Promise<never>((_, reject) => {
      clientSignal?.addEventListener(
        'abort',
        () => reject(new Error('Client aborted advisor request')),
        { once: true }
      );
    });

    // Ensure late rejection on responsePromise never causes unhandledRejection if race exits early
    responsePromise.catch(() => undefined);

    const response = await Promise.race([responsePromise, timeoutPromise, abortPromise]);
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
    // Disambiguate client disconnect (non-retryable 499) from server-enforced attempt timeout
    if (clientSignal?.aborted && !timedOut) {
      return {
        ok: false,
        retryable: false,
        httpStatus: 499,
        code: 'REQUEST_ABORTED',
        userMessage: 'Advisor request was cancelled.',
        internalDetail: 'Client disconnected during generation',
      };
    }
    const classified = classifyGeminiError(
      timedOut ? new Error('Gemini request timeout exceeded') : err
    );
    return {
      ok: false,
      retryable: classified.retryable,
      httpStatus: classified.httpStatus,
      code: classified.code,
      userMessage: classified.userMessage,
      internalDetail: classified.internalDetail,
    };
  } finally {
    // Release timer and abort listener on every exit path to avoid leaks across requests
    if (timeoutId) clearTimeout(timeoutId);
    clientSignal?.removeEventListener('abort', onClientAbort);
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
    const clientAbortController = new AbortController();
    const onResponseClose = () => {
      if (!res.writableEnded) {
        clientAbortController.abort();
      }
    };
    res.on('close', onResponseClose);

    try {
      const clientIp = resolveClientIp({
        remoteAddress: req.socket?.remoteAddress ?? req.ip,
        forwardedFor: req.headers['x-forwarded-for'],
        trustProxy: process.env.TRUST_PROXY === 'true',
      });

      const result = await processAdvisorRequest(
        {
          body: req.body,
          clientIp,
          signal: clientAbortController.signal,
          isAborted: () => clientAbortController.signal.aborted || res.writableEnded,
        },
        {
          getApiKey: getConfiguredGeminiKey,
          rateLimiter: advisorRateLimiter,
          log: (entry) => {
            if (isProduction) return;
            console.info('[BreatheCity Advisor]', JSON.stringify(entry));
          },
          callModel: (apiKey, modelName, prompt, timeoutMs, signal) => {
            const ai = new GoogleGenAI({
              apiKey,
              httpOptions: {
                headers: {
                  'User-Agent': 'aistudio-build',
                },
              },
            });
            return callGeminiOnce(ai, modelName, prompt, timeoutMs, signal);
          },
        }
      );

      if (!result || clientAbortController.signal.aborted || res.writableEnded) {
        return;
      }

      if (result.headers) {
        for (const [key, value] of Object.entries(result.headers)) {
          res.setHeader(key, value);
        }
      }
      res.status(result.status).json(result.body);
    } finally {
      res.off('close', onResponseClose);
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
