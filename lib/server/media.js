import { getClient, withModel, IMAGE_RULES, UserFacingError, hasApiKey, shortError } from './gemini';

// Images: Nano Banana (gemini-3.1-flash-image / gemini-3.1-flash-lite-image) through the
// Interactions API, as in the Gemini API image-generation docs.
// Video: Gemini Omni (gemini-omni-1.2-flash) through the Interactions API — Veo is
// deprecated in the Gemini API.

export const IMAGE_STYLES = {
  illustration: 'Colorful, friendly children\'s book illustration, soft shapes, clean white background.',
  coloring:
    'Black and white coloring page for children: thick clean black outlines only, no shading, no gray, no color, pure white background, large simple shapes.',
  sticker: 'Cute flat vector sticker/icon, bold outline, bright colors, white background.',
  realistic: 'Clear realistic educational photograph style, natural light.',
  watercolor: 'Gentle watercolor illustration, warm soft colors.',
};

const ASPECTS = new Set(['1:1', '3:4', '4:3', '16:9', '9:16', '2:3', '3:2']);

/** fast=true uses the Lite image model (1K, quickest and cheapest). */
export async function generateImage({ description, style = 'illustration', aspect = '1:1', fast = false }) {
  if (!description?.trim()) throw new UserFacingError('כתבי מה לצייר.');
  const ai = getClient();
  const prompt = `${description}\n\nStyle: ${IMAGE_STYLES[style] || IMAGE_STYLES.illustration}\n\n${IMAGE_RULES}`;
  const res = await withModel(fast ? 'imageFast' : 'image', (model) =>
    ai.interactions.create({
      model,
      input: prompt,
      response_format: { type: 'image', aspect_ratio: ASPECTS.has(aspect) ? aspect : '1:1', image_size: '1K' },
      store: false,
    }),
  );
  const img = res.output_image || findOutput(res, 'image');
  if (!img?.data) throw new UserFacingError('לא התקבלה תמונה. נסי לתאר אחרת.', 502);
  return `data:${img.mime_type || 'image/png'};base64,${img.data}`;
}

function findOutput(interaction, type) {
  for (const step of [...(interaction?.steps || [])].reverse()) {
    if (step.type === 'model_output' && step.content) {
      for (const part of [...step.content].reverse()) if (part.type === type) return part;
    }
  }
  return null;
}

function videoRequest(description, style) {
  const styleText =
    style === 'realistic'
      ? 'Realistic, calm educational footage.'
      : 'Gentle, colorful 3D animation for young children, calm pacing.';
  return {
    input:
      `${description}\n\n${styleText}\n` +
      'In a single unbroken scene. No dialogue or voiceover. No text overlay on screen. Calm soft background music only.\n' +
      IMAGE_RULES,
    response_format: { type: 'video', aspect_ratio: '16:9', duration: '8s', resolution: '720p', delivery: 'uri' },
  };
}

function videoLink(video) {
  const ref = video?.uri || video?.name;
  return ref ? `/api/video/file?ref=${encodeURIComponent(ref)}` : null;
}

/**
 * Starts a video. Runs in the background (background: true) and is polled with
 * interactions.get; if background mode is refused, it waits for the result here.
 */
export async function startVideo({ description, style = 'animation' }) {
  if (!description?.trim()) throw new UserFacingError('כתבי מה יהיה בסרטון.');
  const ai = getClient();
  const req = videoRequest(description, style);
  try {
    const it = await withModel('video', (model) => ai.interactions.create({ model, ...req, background: true }));
    if (it.status === 'completed') return { done: true, file: videoLink(it.output_video || findOutput(it, 'video')) };
    return { operation: it.id };
  } catch (e) {
    if (!/background/i.test(String(e?.message))) throw e;
    console.warn('background video refused, waiting inline:', shortError(e));
    const it = await withModel('video', (model) => ai.interactions.create({ model, ...req }));
    const file = videoLink(it.output_video || findOutput(it, 'video'));
    if (!file) throw new UserFacingError('הסרטון לא נוצר. נסי תיאור אחר.', 502);
    return { done: true, file };
  }
}

export async function videoStatus(id) {
  if (!id) throw new UserFacingError('חסר מזהה סרטון.');
  const ai = getClient();
  const it = await ai.interactions.get(id);
  if (['in_progress', 'queued', 'requires_continuation'].includes(it.status)) return { done: false };
  if (it.status !== 'completed') throw new UserFacingError('יצירת הסרטון נכשלה. נסי תיאור אחר.', 502);
  const file = videoLink(it.output_video || findOutput(it, 'video'));
  if (!file) throw new UserFacingError('הסרטון נחסם על ידי מסנן התוכן. נסי תיאור אחר.', 400);
  return { done: true, file };
}

/** Downloads a generated video file (URI or files/... name) with the server key. */
export async function fetchVideoFile(ref) {
  if (!hasApiKey()) throw new UserFacingError('חסר מפתח.', 503);
  if (!ref) throw new UserFacingError('חסר קובץ.', 400);
  let url;
  if (/^https:\/\//.test(ref)) {
    url = new URL(ref);
    if (url.hostname !== 'generativelanguage.googleapis.com') throw new UserFacingError('כתובת לא חוקית.', 400);
  } else {
    const name = ref.replace(/^\/+/, '');
    if (!/^files\/[\w-]+$/.test(name)) throw new UserFacingError('כתובת לא חוקית.', 400);
    url = new URL(`https://generativelanguage.googleapis.com/v1beta/${name}:download?alt=media`);
  }
  const res = await fetch(url, { headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY }, redirect: 'follow' });
  if (!res.ok) throw new UserFacingError('הסרטון כבר לא זמין. צרי אותו שוב.', 404);
  return res;
}
