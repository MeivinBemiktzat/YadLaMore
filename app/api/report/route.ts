import { guarded, text } from '@/lib/server/guard';

// Until there is an admin screen, reports go to the server log (Vercel > Logs).
export const POST = guarded('report', async (body) => {
  console.warn('[report]', JSON.stringify({ reason: text(body.reason, 1000), title: text(body.title, 200), content: text(body.content, 6000) }));
  return { ok: true };
});
