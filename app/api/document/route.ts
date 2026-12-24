import { checkDocument, createDocument, editDocument } from '@/lib/server/documents';
import { SiteError } from '@/lib/server/errors';
import { guarded } from '@/lib/server/guard';

export const maxDuration = 120;

export const POST = guarded('document', async (body) => {
  if (body.action === 'create') return { doc: await createDocument(body) };
  if (body.action === 'edit') return { doc: await editDocument(body) };
  if (body.action === 'check') return { report: await checkDocument(body) };
  throw new SiteError('פעולה לא מוכרת.');
});
