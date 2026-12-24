import { modelsFor } from '@/lib/server/models';

export const dynamic = 'force-dynamic';

/** Setup check for the site owner. Spends nothing and reveals no secret. */
export function GET() {
  return Response.json({
    keyConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    models: { text: modelsFor('text'), check: modelsFor('check'), image: modelsFor('image'), live: modelsFor('live') },
  });
}
