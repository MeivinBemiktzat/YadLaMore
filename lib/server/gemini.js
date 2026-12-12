import { GoogleGenAI } from '@google/genai';

// One shared client per server instance.
let client = null;

export function hasApiKey() {
  return Boolean(process.env.GEMINI_API_KEY);
}

export function getClient() {
  if (!hasApiKey()) {
    throw new UserFacingError('האתר עדיין לא חובר ל‑AI. מנהל האתר צריך להגדיר מפתח GEMINI_API_KEY.', 503);
  }
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

/** An error whose message is safe and friendly to show to the teacher. */
export class UserFacingError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

// ---------------------------------------------------------------------------
// Model resolution
//
// Google renames and retires models often. Instead of hard-coding one name,
// each kind of work has: an env override, then a pick from the live model list
// (newest version that matches), then a static fallback list.
// ---------------------------------------------------------------------------

const KINDS = {
  text: {
    env: 'GEMINI_TEXT_MODEL',
    action: 'generateContent',
    match: (n) => /^gemini-\d+(\.\d+)?-flash(-\d{3})?$/.test(n),
    fallback: ['gemini-flash-latest', 'gemini-2.5-flash'],
  },
  image: {
    env: 'GEMINI_IMAGE_MODEL',
    action: 'generateContent',
    match: (n) => /^gemini-\d+(\.\d+)?-(flash|pro)-image(-preview)?$/.test(n) && !n.includes('lite'),
    fallback: ['gemini-2.5-flash-image'],
  },
  video: {
    env: 'GEMINI_VIDEO_MODEL',
    action: 'predictLongRunning',
    match: (n) => /^veo-\d/.test(n),
    prefer: (n) => (n.includes('fast') ? 1 : 0) + (n.includes('preview') ? 0 : 0.5),
    fallback: [],
  },
  live: {
    env: 'GEMINI_LIVE_MODEL',
    action: 'bidiGenerateContent',
    match: (n) => /live|native-audio/.test(n) && !n.includes('thinking'),
    fallback: ['gemini-live-2.5-flash-preview'],
  },
};

let modelListCache = { at: 0, models: null };

async function listModels() {
  const now = Date.now();
  if (modelListCache.models && now - modelListCache.at < 30 * 60 * 1000) return modelListCache.models;
  const ai = getClient();
  const out = [];
  try {
    const pager = await ai.models.list({ config: { pageSize: 200 } });
    for await (const m of pager) out.push(m);
  } catch (e) {
    console.error('models.list failed', e?.message);
  }
  modelListCache = { at: now, models: out };
  return out;
}

function versionOf(name) {
  const m = name.match(/-(\d+(?:\.\d+)?)-/) || name.match(/-(\d+(?:\.\d+)?)$/);
  return m ? parseFloat(m[1]) : 0;
}

const resolved = {};

export async function resolveModel(kind) {
  const spec = KINDS[kind];
  if (process.env[spec.env]) return process.env[spec.env];
  if (resolved[kind]) return resolved[kind];
  const models = await listModels();
  const candidates = models
    .map((m) => ({ name: (m.name || '').replace(/^models\//, ''), actions: m.supportedActions || [] }))
    .filter((m) => m.actions.includes(spec.action) && spec.match(m.name))
    .sort((a, b) => {
      const v = versionOf(b.name) - versionOf(a.name);
      if (v) return v;
      const pa = spec.prefer ? spec.prefer(a.name) : 0;
      const pb = spec.prefer ? spec.prefer(b.name) : 0;
      if (pa !== pb) return pb - pa;
      // Prefer stable names over "-preview" ones of the same version.
      return (a.name.includes('preview') ? 1 : 0) - (b.name.includes('preview') ? 1 : 0);
    });
  const pick = candidates[0]?.name || spec.fallback[0] || null;
  if (pick) resolved[kind] = pick;
  return pick;
}

export async function modelStatus() {
  const out = {};
  for (const kind of Object.keys(KINDS)) {
    try {
      out[kind] = await resolveModel(kind);
    } catch {
      out[kind] = null;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// House rules: added to every request so content fits the audience.
// ---------------------------------------------------------------------------

export const HOUSE_RULES = `
את "יד למורה" — עוזרת הוראה למורות ולגננות בחינוך שומר תורה ומצוות.
כללים קבועים לכל תוכן:
- עברית תקנית, ברורה ומותאמת לגיל. שפה נקייה ומכבדת.
- ערכים: יראת שמיים, דרך ארץ, כיבוד הורים ומורים, חסד, אהבת תורה.
- לוח עברי, חגי ישראל ומנהגיהם — לפי המסורת המקובלת.
- אין תוכן על תרבות פופולרית, ספורט, ידוענים, סרטים או מוזיקה חילונית.
- אין תוכן על דתות אחרות או זרמים אחרים, ואין ערעור על עיקרי האמונה.
- אין נושאים של גוף, רבייה, זוגיות או תכנים בלתי צנועים.
- דמויות בשאלות ובסיפורים: בנים, אבות, סבים, רבנים ומלמדים, או בעלי חיים וחפצים. שמות יהודיים.
- הבריאה: העולם נברא בששת ימי בראשית. אין להציג תאריכים של מיליוני שנים.
- אם הנושא שהתבקש אינו מתאים — בחרי נושא קרוב ומתאים, וכתבי זאת בשדה הערה.
`.trim();

export const IMAGE_RULES =
  'Strict content rules for this image: do NOT show any woman, women, or girls older than six, or any part of them. ' +
  'If people are needed, show only boys or men with modest dress (long sleeves, kippah where fitting). ' +
  'Prefer objects, animals, nature, food, buildings and scenes without people. ' +
  'No text or letters inside the image unless explicitly requested. No religious symbols of other religions. ' +
  'Wholesome, warm, child-friendly educational style.';

// ---------------------------------------------------------------------------
// Very simple per-IP rate limiting (per server instance). The site is free for
// now, so this only stops obvious abuse until accounts and payment arrive.
// ---------------------------------------------------------------------------

const buckets = new Map();
const LIMITS = {
  document: { max: 60, windowMs: 60 * 60 * 1000 },
  image: { max: 30, windowMs: 60 * 60 * 1000 },
  video: { max: 4, windowMs: 24 * 60 * 60 * 1000 },
  live: { max: 20, windowMs: 60 * 60 * 1000 },
};

export function rateLimit(req, kind) {
  const ip = (req.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
  const key = `${kind}:${ip}`;
  const { max, windowMs } = LIMITS[kind];
  const now = Date.now();
  const b = buckets.get(key) || { count: 0, reset: now + windowMs };
  if (now > b.reset) {
    b.count = 0;
    b.reset = now + windowMs;
  }
  b.count += 1;
  buckets.set(key, b);
  if (b.count > max) {
    const mins = Math.ceil((b.reset - now) / 60000);
    throw new UserFacingError(`הגעת למכסה הזמנית של האתר החינמי. אפשר לנסות שוב בעוד ${mins} דקות.`, 429);
  }
}

export function errorResponse(e) {
  if (e instanceof UserFacingError) {
    return Response.json({ error: e.message }, { status: e.status });
  }
  console.error(e);
  const msg = String(e?.message || '');
  if (/safety|blocked|SAFETY|PROHIBITED/i.test(msg)) {
    return Response.json({ error: 'הבקשה לא אושרה על ידי מסנן התוכן. נסי לנסח אחרת.' }, { status: 400 });
  }
  if (/quota|RESOURCE_EXHAUSTED|429/i.test(msg)) {
    return Response.json({ error: 'יש עומס כרגע. נסי שוב בעוד דקה.' }, { status: 429 });
  }
  return Response.json({ error: 'משהו השתבש. נסי שוב בעוד רגע.' }, { status: 500 });
}
