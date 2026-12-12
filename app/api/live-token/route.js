import { getClient, resolveModel, errorResponse, rateLimit } from '@/lib/server/gemini';
import { GoogleGenAI } from '@google/genai';

export const runtime = 'nodejs';
export const maxDuration = 20;

// Issues a short-lived token so the browser can talk to Gemini Live directly
// without ever seeing the real API key.
export async function POST(req) {
  try {
    rateLimit(req, 'live');
    getClient(); // throws a friendly error when no key is set
    const model = await resolveModel('live');
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, httpOptions: { apiVersion: 'v1alpha' } });
    const now = Date.now();
    const token = await ai.authTokens.create({
      config: {
        uses: 1,
        expireTime: new Date(now + 30 * 60 * 1000).toISOString(),
        newSessionExpireTime: new Date(now + 2 * 60 * 1000).toISOString(),
        httpOptions: { apiVersion: 'v1alpha' },
      },
    });
    return Response.json({ token: token.name, model, voice: process.env.GEMINI_LIVE_VOICE || null });
  } catch (e) {
    return errorResponse(e);
  }
}
