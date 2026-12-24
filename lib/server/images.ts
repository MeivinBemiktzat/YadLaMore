import 'server-only';
import type { ImageStyle } from '../types';
import { SiteError } from './errors';
import { askJson, gemini, withModel } from './gemini';
import { text } from './guard';
import { MODERATE_IMAGE, imageEditPrompt, imagePrompt } from './prompts';

const RATIOS = ['1:1', '4:3', '3:4', '16:9'] as const;
type Picture = { data: string; mimeType: string };

async function paint(prompt: string, ratio: (typeof RATIOS)[number], source?: Picture): Promise<Picture> {
  return withModel('image', async (model) => {
    const interaction = await gemini().interactions.create({
      model,
      store: false,
      input: source
        ? [
            { type: 'text', text: prompt },
            { type: 'image', data: source.data, mime_type: source.mimeType },
          ]
        : prompt,
      response_format: { type: 'image', aspect_ratio: ratio, image_size: '1K', mime_type: 'image/jpeg' },
    });
    const image = interaction.output_image;
    if (!image?.data) throw new Error(`no image (status ${interaction.status})`);
    return { data: image.data, mimeType: image.mime_type || 'image/jpeg' };
  });
}

async function isSuitable(image: Picture): Promise<boolean> {
  const verdict = (await askJson('check', {
    system: MODERATE_IMAGE,
    input: 'Check this image.',
    image,
    schema: {
      type: 'object',
      properties: { suitable: { type: 'boolean' }, reason: { type: 'string' } },
      required: ['suitable', 'reason'],
    },
  })) as { suitable?: unknown; reason?: unknown };
  if (verdict.suitable !== true) console.warn('[moderation] image rejected:', verdict.reason);
  return verdict.suitable === true;
}

export async function makeImage(body: Record<string, unknown>): Promise<{ image: string }> {
  const description = text(body.description, 1200);
  if (!description) throw new SiteError('תאר מה יהיה בתמונה.');
  const style: ImageStyle = body.style === 'coloring' || body.style === 'photo' ? body.style : 'color';
  const ratio = RATIOS.find((r) => r === body.ratio) ?? '4:3';

  let source: Picture | undefined;
  if (body.source !== undefined) {
    const m = typeof body.source === 'string' ? body.source.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/) : null;
    if (!m) throw new SiteError('התמונה לא תקינה.');
    source = { mimeType: m[1], data: m[2] };
  }

  const prompt = source ? imageEditPrompt(description, style) : imagePrompt(description, style);
  for (let attempt = 0; attempt < 2; attempt++) {
    const image = await paint(prompt, ratio, source);
    if (await isSuitable(image)) return { image: `data:${image.mimeType};base64,${image.data}` };
  }
  throw new SiteError('לא הצלחתי ליצור תמונה מתאימה לתיאור הזה. נסה לתאר אותה אחרת.', 422);
}
