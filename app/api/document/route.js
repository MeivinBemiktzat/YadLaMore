import { createDocument, editDocument, checkDocument } from '@/lib/server/documents';
import { errorResponse, rateLimit } from '@/lib/server/gemini';

export const runtime = 'nodejs';
export const maxDuration = 60;

// POST { action: 'create' | 'edit' | 'check', ... }
export async function POST(req) {
  try {
    const body = await req.json();
    rateLimit(req, 'document');
    if (body.action === 'edit') return Response.json({ doc: await editDocument(body.doc, body.instruction) });
    if (body.action === 'check') return Response.json({ check: await checkDocument(body.doc) });
    return Response.json({ doc: await createDocument(body.params || {}) });
  } catch (e) {
    return errorResponse(e);
  }
}
