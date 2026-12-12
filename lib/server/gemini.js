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
// Google renames and retires models often, and some keys may not list models
// (models.list answers 403). So each kind of work has an ordered candidate list:
//   1. the env override (GEMINI_*_MODEL), if set
//   2. matching models from models.list, newest first (when the key may list)
//   3. a static list of known names, newest first
// withModel() tries them in order and remembers the first one that works.
// ---------------------------------------------------------------------------

const KINDS = {
  text: {
    env: 'GEMINI_TEXT_MODEL',
    action: 'generateContent',
    match: (n) => /^gemini-\d+(\.\d+)?-flash(-preview)?(-\d{3})?$/.test(n),
    fallback: ['gemini-3.7-flash', 'gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3-flash-preview', 'gemini-flash-latest', 'gemini-2.5-flash'],
  },
  image: {
    env: 'GEMINI_IMAGE_MODEL',
    action: 'generateContent',
    match: (n) => /^gemini-\d+(\.\d+)?-(flash|pro)-image(-preview)?$/.test(n) && !n.includes('lite'),
    fallback: ['gemini-3.1-flash-image', 'gemini-3.1-flash-image-preview', 'gemini-3-pro-image-preview', 'gemini-2.5-flash-image'],
  },
  video: {
    env: 'GEMINI_VIDEO_MODEL',
    action: 'predictLongRunning',
    match: (n) => /^veo-\d/.test(n),
    prefer: (n) => (n.includes('fast') ? 1 : 0) + (n.includes('preview') ? 0 : 0.5),
    fallback: ['veo-3.1-fast-generate-preview', 'veo-3.1-generate-preview', 'veo-3.0-fast-generate-001', 'veo-3.0-generate-001'],
  },
  live: {
    env: 'GEMINI_LIVE_MODEL',
    action: 'bidiGenerateContent',
    match: (n) => /live|native-audio/.test(n) && !n.includes('thinking'),
    fallback: [
      'gemini-3.8-live',
      'gemini-3.1-flash-live-preview',
      'gemini-2.5-flash-native-audio-preview-12-2025',
      'gemini-2.5-flash-native-audio-preview-09-2025',
      'gemini-live-2.5-flash-preview',
    ],
  },
};

let modelListCache = { at: 0, models: null, error: null };

async function listModels() {
  const now = Date.now();
  if (modelListCache.models && now - modelListCache.at < 30 * 60 * 1000) return modelListCache.models;
  const ai = getClient();
  const out = [];
  let error = null;
  try {
    const pager = await ai.models.list({ config: { pageSize: 200 } });
    for await (const m of pager) out.push(m);
  } catch (e) {
    // Not fatal: the static candidate lists are used instead.
    error = shortError(e);
    if (!modelListCache.error) console.warn('models.list unavailable, using built-in model names:', error);
  }
  modelListCache = { at: now, models: out, error };
  return out;
}

function versionOf(name) {
  const m = name.match(/-(\d+(?:\.\d+)?)-/) || name.match(/-(\d+(?:\.\d+)?)$/);
  return m ? parseFloat(m[1]) : 0;
}

const working = {}; // kind -> model name that succeeded
const failed = {}; // kind -> Set of names that turned out not to exist

export async function modelCandidates(kind) {
  const spec = KINDS[kind];
  const listed = (await listModels())
    .map((m) => ({ name: (m.name || '').replace(/^models\//, ''), actions: m.supportedActions || [] }))
    .filter((m) => m.actions.includes(spec.action) && spec.match(m.name))
    .sort((a, b) => {
      const v = versionOf(b.name) - versionOf(a.name);
      if (v) return v;
      const pa = spec.prefer ? spec.prefer(a.name) : 0;
      const pb = spec.prefer ? spec.prefer(b.name) : 0;
      if (pa !== pb) return pb - pa;
      return (a.name.includes('preview') ? 1 : 0) - (b.name.includes('preview') ? 1 : 0);
    })
    .map((m) => m.name);
  const all = [working[kind], process.env[spec.env], ...listed, ...spec.fallback].filter(Boolean);
  const bad = failed[kind] || new Set();
  const out = [...new Set(all)].filter((n) => !bad.has(n) || n === process.env[spec.env]);
  return out.length ? out : [...new Set(all)];
}

/** Best current guess for a kind (used by /api/status and the live token). */
export async function resolveModel(kind) {
  return (await modelCandidates(kind))[0] || null;
}

function isModelMissing(e) {
  const msg = String(e?.message || e || '');
  return /\b404\b|NOT_FOUND|is not found|not supported for|does not support|unsupported model|no longer available|deprecated|has been (shut down|retired)/i.test(msg);
}

/** Runs fn(model) with each candidate until one is not "model not found". */
export async function withModel(kind, fn) {
  const names = await modelCandidates(kind);
  if (!names.length) throw new UserFacingError('אין כרגע מודל זמין לפעולה הזו.', 503);
  let last;
  for (const name of names) {
    try {
      const result = await fn(name);
      working[kind] = name;
      return result;
    } catch (e) {
      last = e;
      if (!isModelMissing(e)) throw e;
      console.warn(`model ${name} unavailable for ${kind}: ${shortError(e)}`);
      (failed[kind] ||= new Set()).add(name);
      if (working[kind] === name) delete working[kind];
    }
  }
  throw last;
}

export function shortError(e) {
  const msg = String(e?.message || e || '');
  try {
    const j = JSON.parse(msg);
    return `${j.error?.code || ''} ${j.error?.status || ''} ${j.error?.message || ''}`.trim();
  } catch {
    return msg.slice(0, 300);
  }
}

export async function modelStatus() {
  const out = {};
  for (const kind of Object.keys(KINDS)) {
    try {
      out[kind] = { using: working[kind] || null, candidates: await modelCandidates(kind) };
    } catch {
      out[kind] = null;
    }
  }
  return { models: out, modelListError: modelListCache.error };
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
  if (/PERMISSION_DENIED|API_KEY_INVALID|API key not valid|\b403\b|\b401\b/i.test(msg)) {
    return Response.json({ error: 'מפתח ה‑AI של האתר לא מורשה לפעולה הזו. מנהל האתר צריך לבדוק את המפתח.' }, { status: 502 });
  }
  if (/quota|RESOURCE_EXHAUSTED|429/i.test(msg)) {
    return Response.json({ error: 'יש עומס כרגע. נסי שוב בעוד דקה.' }, { status: 429 });
  }
  return Response.json({ error: 'משהו השתבש. נסי שוב בעוד רגע.' }, { status: 500 });
}
