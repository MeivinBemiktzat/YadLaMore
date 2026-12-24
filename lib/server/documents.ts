import 'server-only';
import { docForModel, normalizeDoc } from '../normalize';
import { GRADES, isTextTool } from '../tools';
import { QUESTION_KINDS, type CreateRequest, type QualityReport, type TextDoc, type TextToolId } from '../types';
import { SiteError } from './errors';
import { askJson } from './gemini';
import { text } from './guard';
import { CHECK_SYSTEM, MODERATE_SYSTEM, createPrompt, editPrompt, writerSystem } from './prompts';

const s = { type: 'string' };
const SECTIONS = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      title: s,
      instructions: s,
      questions: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            kind: { type: 'string', enum: [...QUESTION_KINDS] },
            text: s,
            answer: s,
            points: { type: 'integer' },
            lines: { type: 'integer' },
            options: { type: 'array', items: s },
            pairs: { type: 'array', items: { type: 'object', properties: { right: s, left: s }, required: ['right', 'left'] } },
            exercises: {
              type: 'array',
              items: { type: 'object', properties: { expression: s, answer: s }, required: ['expression', 'answer'] },
            },
            rows: {
              type: 'array',
              items: { type: 'object', properties: { emoji: s, count: { type: 'integer' } }, required: ['emoji', 'count'] },
            },
            trace: s,
          },
          required: ['kind', 'text', 'answer'],
        },
      },
    },
    required: ['title', 'instructions', 'questions'],
  },
};
const CARDS = {
  type: 'array',
  items: { type: 'object', properties: { front: s, back: s, emoji: s }, required: ['front', 'back', 'emoji'] },
};

function schemaFor(type: TextToolId): object {
  const base = { title: s, intro: s, imageIdea: s };
  if (type === 'cards') {
    return { type: 'object', properties: { ...base, cards: CARDS }, required: ['title', 'intro', 'cards'] };
  }
  if (type === 'story') {
    return {
      type: 'object',
      properties: { ...base, paragraphs: { type: 'array', items: s }, sections: SECTIONS },
      required: ['title', 'paragraphs', 'sections', 'imageIdea'],
    };
  }
  return { type: 'object', properties: { ...base, sections: SECTIONS }, required: ['title', 'intro', 'sections', 'imageIdea'] };
}

const MODERATION_SCHEMA = {
  type: 'object',
  properties: { suitable: { type: 'boolean' }, reason: s },
  required: ['suitable', 'reason'],
};

async function isSuitable(doc: TextDoc): Promise<boolean> {
  const verdict = (await askJson('check', {
    system: MODERATE_SYSTEM,
    input: JSON.stringify(docForModel(doc)),
    schema: MODERATION_SCHEMA,
  })) as { suitable?: unknown; reason?: unknown };
  if (verdict.suitable !== true) console.warn('[moderation] text rejected:', verdict.reason);
  return verdict.suitable === true;
}

async function write(input: string, base: { type: TextToolId; grade: string; topic: string }): Promise<TextDoc> {
  // A second try covers a malformed answer or one the content check rejected.
  let rejected = false;
  for (let attempt = 0; attempt < 2; attempt++) {
    const doc = normalizeDoc(await askJson('text', { system: writerSystem, input, schema: schemaFor(base.type) }), base);
    if (!doc) continue;
    if (await isSuitable(doc)) return doc;
    rejected = true;
  }
  throw new SiteError(
    rejected ? 'לא הצלחתי להכין תוכן מתאים לנושא הזה. נסה לנסח אותו אחרת.' : 'היצירה לא הצליחה הפעם. נסה שוב.',
    422,
  );
}

export async function createDocument(body: Record<string, unknown>): Promise<TextDoc> {
  if (!isTextTool(body.tool)) throw new SiteError('לא נבחר מה להכין.');
  const topic = text(body.topic, 1000);
  if (!topic) throw new SiteError('חסר נושא. כתוב על מה החומר.');
  const request: CreateRequest = {
    tool: body.tool,
    topic,
    grade: GRADES.includes(body.grade as string) ? (body.grade as string) : text(body.grade, 40) || 'כיתה ג׳',
    kind: text(body.kind, 120),
    difficulty: text(body.difficulty, 60),
    count: Math.min(24, Math.max(1, Math.round(Number(body.count)) || 0)) || undefined,
  };
  return write(createPrompt(request), { type: request.tool, grade: request.grade, topic });
}

function readDoc(value: unknown): TextDoc {
  const raw = value as Partial<TextDoc> | null;
  if (raw && isTextTool(raw.type)) {
    const doc = normalizeDoc(raw, { type: raw.type, grade: text(raw.grade, 40), topic: text(raw.topic, 1000) });
    if (doc) return doc;
  }
  throw new SiteError('המסמך לא תקין.');
}

export async function editDocument(body: Record<string, unknown>): Promise<TextDoc> {
  const doc = readDoc(body.doc);
  const instruction = text(body.instruction, 2000);
  if (!instruction) throw new SiteError('כתוב מה לתקן.');
  return write(editPrompt(docForModel(doc), instruction, doc), doc);
}

export async function checkDocument(body: Record<string, unknown>): Promise<QualityReport> {
  const doc = readDoc(body.doc);
  const report = (await askJson('text', {
    system: CHECK_SYSTEM,
    input: `כיתה: ${doc.grade}\n${JSON.stringify(docForModel(doc))}`,
    schema: {
      type: 'object',
      properties: {
        ok: { type: 'boolean' },
        issues: {
          type: 'array',
          items: { type: 'object', properties: { where: s, problem: s, fix: s }, required: ['where', 'problem', 'fix'] },
        },
      },
      required: ['ok', 'issues'],
    },
  })) as { issues?: unknown };
  const issues = (Array.isArray(report.issues) ? report.issues : [])
    .map((i) => ({ where: text(i?.where, 200), problem: text(i?.problem, 400), fix: text(i?.fix, 400) }))
    .filter((i) => i.problem)
    .slice(0, 12);
  return { ok: issues.length === 0, issues };
}
