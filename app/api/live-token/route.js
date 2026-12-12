import { getClient, modelCandidates, errorResponse, rateLimit } from '@/lib/server/gemini';
import { GoogleGenAI } from '@google/genai';

export const runtime = 'nodejs';
export const maxDuration = 20;

// Issues a short-lived token so the browser can talk to Gemini Live directly
// without ever seeing the real API key (v1beta, as in Google's ephemeral-token example). The browser tries the candidate models
// in order (one token, a few uses) until one connects.
export async function POST(req) {
  try {
    rateLimit(req, 'live');
    getClient(); // throws a friendly error when no key is set
    const models = (await modelCandidates('live')).slice(0, 5);
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, httpOptions: { apiVersion: 'v1beta' } });
    const now = Date.now();
    const token = await ai.authTokens.create({
      config: {
        uses: models.length + 1,
        expireTime: new Date(now + 30 * 60 * 1000).toISOString(),
        newSessionExpireTime: new Date(now + 2 * 60 * 1000).toISOString(),
        httpOptions: { apiVersion: 'v1beta' },
      },
    });
    return Response.json({ token: token.name, models, voice: process.env.GEMINI_LIVE_VOICE || null });
  } catch (e) {
    return errorResponse(e);
  }
}
