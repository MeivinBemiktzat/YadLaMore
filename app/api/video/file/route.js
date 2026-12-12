import { fetchVideoFile } from '@/lib/server/media';
import { errorResponse } from '@/lib/server/gemini';

export const runtime = 'nodejs';
export const maxDuration = 60;

// Streams the finished video so the API key never reaches the browser.
export async function GET(req) {
  try {
    const q = new URL(req.url).searchParams;
    const res = await fetchVideoFile(q.get('ref') || q.get('uri'));
    return new Response(res.body, {
      headers: {
        'Content-Type': res.headers.get('content-type') || 'video/mp4',
        'Content-Disposition': 'inline; filename="yad-lamore-video.mp4"',
        'Cache-Control': 'private, max-age=3600',
      },
    });
  } catch (e) {
    return errorResponse(e);
  }
}
