import {
  QUESTION_KINDS, type Card, type Question, type QuestionKind, type Section, type TextDoc, type TextToolId,
} from './types.ts';

// The model's JSON is schema-shaped but its values are still untrusted: this
// file turns it into a document the page can always render, and recomputes
// everything that can be computed (arithmetic answers, the 100-point total).

type Raw = Record<string, unknown>;

const str = (v: unknown, max = 2000): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const list = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const clamp = (v: unknown, min: number, max: number, fallback: number): number => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

let counter = 0;
const newId = () => `${Date.now().toString(36)}${(counter++).toString(36)}`;

/** Emoji of people are dropped; objects, animals and food stay. */
const PEOPLE = /[\u{1F385}\u{1F3C2}-\u{1F3C4}\u{1F3C7}\u{1F3CA}-\u{1F3CC}\u{1F466}-\u{1F483}\u{1F485}-\u{1F487}\u{1F48F}\u{1F491}\u{1F574}\u{1F575}\u{1F57A}\u{1F645}-\u{1F647}\u{1F64B}\u{1F64D}\u{1F64E}\u{1F6A3}\u{1F6B4}-\u{1F6B6}\u{1F6C0}\u{1F6CC}\u{1F926}\u{1F930}-\u{1F93E}\u{1F977}\u{1F9B8}\u{1F9B9}\u{1F9CD}-\u{1F9CF}\u{1F9D1}-\u{1F9DF}\u{1FAC3}-\u{1FAC5}]/u;

export function safeEmoji(value: unknown, fallback = ''): string {
  const text = str(value, 24);
  if (!text || PEOPLE.test(text)) return fallback;
  const first = [...new Intl.Segmenter('he', { granularity: 'grapheme' }).segment(text)][0]?.segment ?? '';
  return /\p{Extended_Pictographic}/u.test(first) ? first : fallback;
}

/** Solves "a op b" (whole numbers); null when the expression is anything else. */
export function solve(expression: string): string | null {
  const m = expression.replace(/[\s=_?]/g, '').match(/^(\d{1,6})([+\-−–×xX*·:÷/])(\d{1,6})$/);
  if (!m) return null;
  const a = Number(m[1]);
  const b = Number(m[3]);
  if ('+'.includes(m[2])) return String(a + b);
  if ('-−–'.includes(m[2])) return String(a - b);
  if ('×xX*·'.includes(m[2])) return String(a * b);
  if (b === 0) return null;
  const rest = a % b;
  return rest === 0 ? String(a / b) : null;
}

function question(raw: Raw): Question | null {
  let kind: QuestionKind = QUESTION_KINDS.includes(raw.kind as QuestionKind) ? (raw.kind as QuestionKind) : 'open';
  const text = str(raw.text);
  const q: Question = { id: newId(), kind, text, answer: str(raw.answer) };
  const points = Number(raw.points);
  if (Number.isFinite(points) && points > 0) q.points = points;

  if (kind === 'choice') {
    q.options = (Array.isArray(raw.options) ? raw.options : [])
      .map((o) => str(o, 300).replace(/^\s*[א-ד1-4][.)]\s+/, ''))
      .filter(Boolean)
      .slice(0, 6);
    if (q.options.length < 2) kind = 'open';
  }
  if (kind === 'match') {
    q.pairs = list(raw.pairs)
      .map((p) => ({ right: str(p.right, 200), left: str(p.left, 200) }))
      .filter((p) => p.right && p.left)
      .slice(0, 10);
    if (q.pairs.length < 2) kind = 'open';
  }
  if (kind === 'math') {
    q.exercises = list(raw.exercises)
      .map((e) => {
        const expression = str(e.expression, 60).replace(/\s*=\s*[_?]*\s*$/, '');
        return { expression, answer: solve(expression) ?? str(e.answer, 60) };
      })
      .filter((e) => e.expression)
      .slice(0, 30);
    if (!q.exercises.length) kind = 'open';
  }
  if (kind === 'count') {
    q.rows = list(raw.rows)
      .map((r) => ({ emoji: safeEmoji(r.emoji, '⭐'), count: clamp(r.count, 1, 20, 3) }))
      .slice(0, 8);
    if (!q.rows.length) kind = 'draw';
  }
  if (kind === 'trace') {
    q.trace = str(raw.trace, 40);
    if (!q.trace) kind = 'draw';
  }
  if (kind === 'open') {
    q.lines = clamp(raw.lines, 1, 12, 3);
    delete q.options;
    delete q.pairs;
    delete q.exercises;
  }
  q.kind = kind;
  if (!q.text && (kind === 'open' || kind === 'choice' || kind === 'truefalse' || kind === 'fill')) return null;
  return q;
}

/** Scales points to whole numbers that add up to exactly 100. */
export function balancePoints(sections: Section[]): void {
  const all = sections.flatMap((s) => s.questions);
  if (!all.length) return;
  const weights = all.map((q) => (q.points && q.points > 0 ? q.points : 1));
  const total = weights.reduce((a, b) => a + b, 0);
  const exact = weights.map((w) => (w / total) * 100);
  const points = exact.map((p) => Math.max(1, Math.floor(p)));
  let missing = 100 - points.reduce((a, b) => a + b, 0);
  const order = exact.map((p, i) => [p - Math.floor(p), i] as const).sort((a, b) => b[0] - a[0]);
  for (let i = 0; missing > 0; i++, missing--) points[order[i % order.length][1]]++;
  all.forEach((q, i) => (q.points = points[i]));
}

export function normalizeDoc(
  raw: unknown,
  base: { type: TextToolId; grade: string; topic: string },
): TextDoc | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Raw;

  const sections: Section[] = list(r.sections)
    .map((s) => ({
      id: newId(),
      title: str(s.title, 200),
      instructions: str(s.instructions, 500),
      questions: list(s.questions).map(question).filter((q): q is Question => q !== null).slice(0, 40),
    }))
    .filter((s) => s.questions.length)
    .slice(0, 12);

  const cards: Card[] = list(r.cards)
    .map((c) => ({ id: newId(), front: str(c.front, 160), back: str(c.back, 240), emoji: safeEmoji(c.emoji) }))
    .filter((c) => c.front)
    .slice(0, 48);

  const paragraphs = (Array.isArray(r.paragraphs) ? r.paragraphs : [])
    .map((p) => str(p, 3000))
    .filter(Boolean)
    .slice(0, 40);

  const doc: TextDoc = {
    type: base.type,
    title: str(r.title, 200) || base.topic,
    grade: base.grade,
    topic: base.topic,
    intro: str(r.intro, 1500),
    sections: base.type === 'cards' ? [] : sections,
    cards: base.type === 'cards' ? cards : [],
    paragraphs: base.type === 'story' ? paragraphs : [],
    imageIdea: str(r.imageIdea, 500),
  };

  if (doc.type === 'cards' && !doc.cards.length) return null;
  if (doc.type === 'story' && !doc.paragraphs.length) return null;
  if ((doc.type === 'worksheet' || doc.type === 'test') && !doc.sections.length) return null;

  if (doc.type === 'test') balancePoints(doc.sections);
  else doc.sections.forEach((s) => s.questions.forEach((q) => delete q.points));
  return doc;
}

/** What the text model sees: no image bytes, no internal ids. */
export function docForModel(doc: TextDoc): Record<string, unknown> {
  return {
    title: doc.title,
    intro: doc.intro,
    imageIdea: doc.imageIdea,
    ...(doc.type === 'cards' ? { cards: doc.cards.map(({ id: _, ...c }) => c) } : {}),
    ...(doc.type === 'story' ? { paragraphs: doc.paragraphs } : {}),
    ...(doc.type !== 'cards'
      ? {
          sections: doc.sections.map((s) => ({
            title: s.title,
            instructions: s.instructions,
            questions: s.questions.map(({ id: _, ...q }) => q),
          })),
        }
      : {}),
  };
}
