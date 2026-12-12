/**
 * Providers for the rehearsal: the kit's order and settings (api/_lib/ai.ts providersFromEnv:
 * Groq, then Gemini; same env vars; no SDK retries; short reasoning), but warmer, because a
 * scammer who repeats one line is no practice. The kit factory fixes temperature at 0.2 and lives
 * in Laptop A's file; a request to make it configurable is in docs/progress/b.md.
 */
import type { z } from 'zod';
import { fastThinking, type AiProvider } from '../ai.js';

export const REHEARSAL_TEMPERATURE = 0.7;
const MAX_OUTPUT_TOKENS = 600;

export function rehearsalProviders(env: NodeJS.ProcessEnv = process.env): AiProvider[] {
  const out: AiProvider[] = [];
  const common = { temperature: REHEARSAL_TEMPERATURE, maxOutputTokens: MAX_OUTPUT_TOKENS, maxRetries: 0 } as const;
  if (env.GROQ_API_KEY && env.GROQ_MODEL) {
    const apiKey = env.GROQ_API_KEY;
    const model = env.GROQ_MODEL;
    out.push({
      name: 'groq',
      model,
      async generate({ system, prompt, signal, schema }) {
        const [{ generateObject }, { createGroq }] = await Promise.all([import('ai'), import('@ai-sdk/groq')]);
        const opts = fastThinking('groq', model);
        const r = await generateObject({
          ...common,
          schema: schema as z.ZodType,
          model: createGroq({ apiKey })(model),
          ...(opts ? { providerOptions: opts } : {}),
          system,
          prompt,
          abortSignal: signal,
        });
        return r.object;
      },
    });
  }
  if (env.GEMINI_API_KEY && env.GEMINI_MODEL) {
    const apiKey = env.GEMINI_API_KEY;
    const model = env.GEMINI_MODEL;
    out.push({
      name: 'gemini',
      model,
      async generate({ system, prompt, signal, schema }) {
        const [{ generateObject }, { createGoogleGenerativeAI }] = await Promise.all([
          import('ai'),
          import('@ai-sdk/google'),
        ]);
        const opts = fastThinking('gemini', model);
        const r = await generateObject({
          ...common,
          schema: schema as z.ZodType,
          model: createGoogleGenerativeAI({ apiKey })(model),
          ...(opts ? { providerOptions: opts } : {}),
          system,
          prompt,
          abortSignal: signal,
        });
        return r.object;
      },
    });
  }
  return out;
}
