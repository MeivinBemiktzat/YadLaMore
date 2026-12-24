import 'server-only';
import { SiteError } from './errors';

// There is no login yet, so this is the only thing between the public and the
// API key. Counters live in memory per server instance: they slow abuse down,
// they do not replace a spending cap in Google AI Studio.
const HOUR = 60 * 60 * 1000;
const LIMITS = { document: 40, image: 25, live: 20, report: 10 } as const;
const hits = new Map<string, number[]>();

function countHit(bucket: keyof typeof LIMITS, ip: string) {
  const now = Date.now();
  const key = `${bucket}:${ip}`;
  const recent = (hits.get(key) ?? []).filter((t) => now - t < HOUR);
  if (recent.length >= LIMITS[bucket]) {
    throw new SiteError('הגעת למספר הפעולות המרבי לשעה. נסה שוב בעוד זמן מה.', 429);
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) {
    for (const [k, times] of hits) if (now - times[times.length - 1] > HOUR) hits.delete(k);
  }
}

function checkOrigin(request: Request) {
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  let originHost: string | null = null;
  try {
    originHost = origin ? new URL(origin).host : null;
  } catch {
    originHost = null;
  }
  if (!originHost || originHost !== host) throw new SiteError('הבקשה לא הגיעה מהאתר.', 403);
}

type Body = Record<string, unknown>;

/** Wraps a POST handler: origin check, rate limit, JSON body, Hebrew errors. */
export function guarded(bucket: keyof typeof LIMITS, handler: (body: Body) => Promise<unknown>) {
  return async (request: Request): Promise<Response> => {
    try {
      checkOrigin(request);
      const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
      countHit(bucket, ip);
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        throw new SiteError('הבקשה לא תקינה.');
      }
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw new SiteError('הבקשה לא תקינה.');
      return Response.json(await handler(body as Body));
    } catch (error) {
      if (error instanceof SiteError) return Response.json({ error: error.message }, { status: error.status });
      console.error(`[${bucket}]`, error);
      return Response.json({ error: 'משהו השתבש אצלנו. נסה שוב בעוד רגע.' }, { status: 500 });
    }
  };
}

export function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}
