import { guarded } from '@/lib/server/guard';
import { makeImage } from '@/lib/server/images';

export const maxDuration = 180;

export const POST = guarded('image', makeImage);
