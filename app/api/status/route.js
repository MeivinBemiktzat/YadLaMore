import { getClient, hasApiKey, modelStatus, withModel, shortError } from '@/lib/server/gemini';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Health check for the site owner.
//   /api/status          — is the key set, which models are candidates
//   /api/status?test=1   — also runs one tiny text request and reports the result
export async function GET(req) {
  if (!hasApiKey()) return Response.json({ ok: false, key: false });
  const out = { ok: true, key: true, ...(await modelStatus()) };
  if (new URL(req.url).searchParams.get('test')) {
    try {
      const ai = getClient();
      let used = null;
      const res = await withModel('text', (model) => {
        used = model;
        return ai.interactions.create({ model, input: 'ענו במילה אחת: שלום', store: false });
      });
      out.test = { ok: true, model: used, reply: (res.output_text || '').slice(0, 50) };
    } catch (e) {
      out.ok = false;
      out.test = { ok: false, error: shortError(e) };
    }
  }
  return Response.json(out);
}
