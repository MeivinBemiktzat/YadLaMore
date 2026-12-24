import { guarded } from '@/lib/server/guard';
import { createLiveToken } from '@/lib/server/live';

export const POST = guarded('live', (body) => createLiveToken(Number(body.attempt) || 0));
