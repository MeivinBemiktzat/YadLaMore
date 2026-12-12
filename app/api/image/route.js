import { generateImage } from '@/lib/server/media';
import { errorResponse, rateLimit } from '@/lib/server/gemini';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req) {
  try {
    const body = await req.json();
    rateLimit(req, 'image');
    const image = await generateImage(body);
    return Response.json({ image });
  } catch (e) {
    return errorResponse(e);
  }
}
