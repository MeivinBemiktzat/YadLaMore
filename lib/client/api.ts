import type { CreateRequest, ImageDoc, ImageStyle, QualityReport, TextDoc } from '../types';

async function post<T>(path: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('אין חיבור לאתר. בדוק את האינטרנט ונסה שוב.');
  }
  // A filtered connection may answer with an HTML page instead of JSON.
  const data = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok || !data) throw new Error(data?.error || 'השרת לא ענה כמו שצריך. נסה שוב בעוד רגע.');
  return data;
}

const bare = (doc: TextDoc): TextDoc => ({ ...doc, image: undefined });

export const createDoc = async (request: CreateRequest) =>
  (await post<{ doc: TextDoc }>('/api/document', { action: 'create', ...request })).doc;

export const editDoc = async (doc: TextDoc, instruction: string): Promise<TextDoc> => ({
  ...(await post<{ doc: TextDoc }>('/api/document', { action: 'edit', doc: bare(doc), instruction })).doc,
  image: doc.image,
});

export const checkDoc = async (doc: TextDoc) =>
  (await post<{ report: QualityReport }>('/api/document', { action: 'check', doc: bare(doc) })).report;

export const createImage = async (description: string, style: ImageStyle, ratio = '4:3', source?: string) =>
  (await post<{ image: string }>('/api/image', { description, style, ratio, source })).image;

export const createImageDoc = async (prompt: string, style: ImageStyle): Promise<ImageDoc> => ({
  type: 'image',
  title: prompt.length > 60 ? `${prompt.slice(0, 57)}…` : prompt,
  prompt,
  style,
  image: await createImage(prompt, style),
});

export const illustrate = (doc: TextDoc) => createImage(doc.imageIdea || `${doc.title}. ${doc.topic}`, 'color', '16:9');

export const reportContent = (reason: string, title: string, content: string) =>
  post<{ ok: true }>('/api/report', { reason, title, content });

export interface LiveTicket {
  token: string;
  model: string;
  maxMinutes: number;
  hasNext: boolean;
}
export const liveTicket = (attempt: number) => post<LiveTicket>('/api/live-token', { attempt });

export const messageOf = (error: unknown) => (error instanceof Error && error.message ? error.message : 'משהו השתבש. נסה שוב.');
