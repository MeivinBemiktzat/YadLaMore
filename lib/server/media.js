import { GenerateVideosOperation } from '@google/genai';
import { getClient, resolveModel, IMAGE_RULES, UserFacingError, hasApiKey } from './gemini';

export const IMAGE_STYLES = {
  illustration: 'Colorful, friendly children\'s book illustration, soft shapes, clean white background.',
  coloring:
    'Black and white coloring page for children: thick clean black outlines only, no shading, no gray, no color, pure white background, large simple shapes.',
  sticker: 'Cute flat vector sticker/icon, bold outline, bright colors, white background.',
  realistic: 'Clear realistic educational photograph style, natural light.',
  watercolor: 'Gentle watercolor illustration, warm soft colors.',
};

export async function generateImage({ description, style = 'illustration', aspect = '1:1' }) {
  if (!description?.trim()) throw new UserFacingError('כתבי מה לצייר.');
  const ai = getClient();
  const model = await resolveModel('image');
  const prompt = `${description}\n\nStyle: ${IMAGE_STYLES[style] || IMAGE_STYLES.illustration}\n\n${IMAGE_RULES}`;

  if (/^imagen/.test(model)) {
    const res = await ai.models.generateImages({
      model,
      prompt,
      config: { numberOfImages: 1, aspectRatio: aspect },
    });
    const img = res.generatedImages?.[0]?.image;
    if (!img?.imageBytes) throw new UserFacingError('לא התקבלה תמונה. נסי תיאור אחר.', 502);
    return `data:${img.mimeType || 'image/png'};base64,${img.imageBytes}`;
  }

  const res = await ai.models.generateContent({
    model,
    contents: prompt,
    config: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: aspect } },
  });
  const parts = res.candidates?.[0]?.content?.parts || [];
  const part = parts.find((p) => p.inlineData?.data);
  if (!part) throw new UserFacingError('לא התקבלה תמונה. נסי לתאר אחרת.', 502);
  return `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
}

export async function startVideo({ description, style = 'animation' }) {
  if (!description?.trim()) throw new UserFacingError('כתבי מה יהיה בסרטון.');
  const ai = getClient();
  const model = await resolveModel('video');
  if (!model) throw new UserFacingError('יצירת סרטונים עדיין לא זמינה במפתח של האתר.', 503);
  const styleText =
    style === 'realistic'
      ? 'Realistic, calm educational footage.'
      : 'Gentle, colorful 3D animation for young children, calm pacing.';
  const op = await ai.models.generateVideos({
    model,
    prompt: `${description}\n\n${styleText}\nNo speech, no text on screen. ${IMAGE_RULES}`,
    config: { numberOfVideos: 1, aspectRatio: '16:9' },
  });
  return { operation: op.name };
}

export async function videoStatus(name) {
  if (!name) throw new UserFacingError('חסר מזהה סרטון.');
  const ai = getClient();
  const pending = new GenerateVideosOperation();
  pending.name = name;
  const op = await ai.operations.getVideosOperation({ operation: pending });
  if (!op.done) return { done: false };
  if (op.error) throw new UserFacingError('יצירת הסרטון נכשלה. נסי תיאור אחר.', 502);
  const vid = op.response?.generatedVideos?.[0]?.video;
  if (!vid?.uri) throw new UserFacingError('הסרטון נחסם על ידי מסנן התוכן. נסי תיאור אחר.', 400);
  return { done: true, file: `/api/video/file?uri=${encodeURIComponent(vid.uri)}` };
}

export async function fetchVideoFile(uri) {
  if (!hasApiKey()) throw new UserFacingError('חסר מפתח.', 503);
  const u = new URL(uri);
  if (u.hostname !== 'generativelanguage.googleapis.com') throw new UserFacingError('כתובת לא חוקית.', 400);
  const res = await fetch(u, { headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY }, redirect: 'follow' });
  if (!res.ok) throw new UserFacingError('הסרטון כבר לא זמין. צרי אותו שוב.', 404);
  return res;
}
