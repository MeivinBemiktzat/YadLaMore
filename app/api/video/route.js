import { startVideo, videoStatus } from '@/lib/server/media';
import { errorResponse, rateLimit } from '@/lib/server/gemini';

export const runtime = 'nodejs';
export const maxDuration = 30;

// POST starts a video, GET ?op=... reports progress.
export async function POST(req) {
  try {
    const body = await req.json();
    rateLimit(req, 'video');
    return Response.json(await startVideo(body));
  } catch (e) {
    return errorResponse(e);
  }
}

export async function GET(req) {
  try {
    const op = new URL(req.url).searchParams.get('op');
    return Response.json(await videoStatus(op));
  } catch (e) {
    return errorResponse(e);
  }
}
