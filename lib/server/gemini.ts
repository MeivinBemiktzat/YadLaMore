import 'server-only';
import { GoogleGenAI } from '@google/genai';
import { SiteError } from './errors';
import { modelsFor, type Job } from './models';

let client: GoogleGenAI | null = null;

export function gemini(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new SiteError('האתר עדיין לא מחובר ל־AI. מנהל האתר צריך להגדיר מפתח.', 503);
  // v1beta is what ephemeral Live API tokens require.
  client ??= new GoogleGenAI({ apiKey, httpOptions: { apiVersion: 'v1beta' } });
  return client;
}

export function errorStatus(error: unknown): number {
  const e = error as { status?: unknown; statusCode?: unknown } | null;
  const status = Number(e?.status ?? e?.statusCode);
  return Number.isFinite(status) ? status : 0;
}

/** Hebrew explanation when Google refuses the key itself; null for other errors. */
export function keyProblem(error: unknown): SiteError | null {
  const status = errorStatus(error);
  const message = error instanceof Error ? error.message : String(error);
  if (status === 401 || /api key not valid|API_KEY_INVALID/i.test(message)) {
    return new SiteError('מפתח ה־AI של האתר לא תקין. מנהל האתר צריך להחליף אותו.', 503);
  }
  if (status === 403) {
    return new SiteError('גוגל דוחה את מפתח ה־AI של האתר (אין לו הרשאה). מנהל האתר צריך להחליף אותו.', 503);
  }
  return null;
}

const lastGood = new Map<Job, string>();

/**
 * Runs `call` with each model for the job until one answers. A bad key stops
 * at once; a missing, busy or over-quota model moves on to the next.
 */
export async function withModel<T>(job: Job, call: (model: string) => Promise<T>): Promise<T> {
  const all = modelsFor(job);
  const good = lastGood.get(job);
  const order = good ? [good, ...all.filter((m) => m !== good)] : all;
  let sawQuota = false;
  let lastError: unknown;

  for (const model of order) {
    try {
      const result = await call(model);
      lastGood.set(job, model);
      return result;
    } catch (error) {
      if (error instanceof SiteError) throw error;
      lastError = error;
      const status = errorStatus(error);
      const message = error instanceof Error ? error.message : String(error);
      console.error(`[gemini:${job}] ${model} -> ${status || 'error'}: ${message.slice(0, 400)}`);
      // A 403 can be about one model only, so the others still get a chance.
      const problem = status === 403 ? null : keyProblem(error);
      if (problem) throw problem;
      if (status === 429) sawQuota = true;
      if (good === model) lastGood.delete(job);
    }
  }
  if (sawQuota) {
    throw new SiteError(
      job === 'image'
        ? 'אי אפשר ליצור תמונות כרגע: המכסה נגמרה, או שהמפתח של האתר לא כולל תמונות.'
        : 'יש עומס כרגע. נסה שוב בעוד דקה.',
      429,
    );
  }
  throw keyProblem(lastError) ?? lastError;
}

/** One structured answer from a text model. */
export async function askJson(
  job: 'text' | 'check',
  request: { system: string; input: string; image?: { data: string; mimeType: string }; schema: object },
): Promise<unknown> {
  return withModel(job, async (model) => {
    const interaction = await gemini().interactions.create({
      model,
      store: false,
      system_instruction: request.system,
      input: request.image
        ? [
            { type: 'text', text: request.input },
            { type: 'image', data: request.image.data, mime_type: request.image.mimeType },
          ]
        : request.input,
      response_format: { type: 'text', mime_type: 'application/json', schema: request.schema as Record<string, unknown> },
      generation_config: { thinking_level: job === 'text' ? 'low' : 'minimal' },
    });
    const output = interaction.output_text;
    if (!output) throw new Error(`empty answer (status ${interaction.status})`);
    return JSON.parse(output) as unknown;
  });
}
