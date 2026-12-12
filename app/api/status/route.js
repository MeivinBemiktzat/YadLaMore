import { hasApiKey, modelStatus } from '@/lib/server/gemini';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Health check for the site owner: is the key set, and which models were picked.
export async function GET() {
  if (!hasApiKey()) return Response.json({ ok: false, key: false });
  return Response.json({ ok: true, key: true, models: await modelStatus() });
}
