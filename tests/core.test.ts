import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { answerText } from '../lib/answers.ts';
import { docForModel, normalizeDoc, safeEmoji, solve } from '../lib/normalize.ts';
import { paginate } from '../lib/paginate.ts';
import { shuffled } from '../lib/shuffle.ts';

const base = { type: 'worksheet', grade: 'כיתה ב׳', topic: 'חיבור' } as const;
const wrap = (questions: object[]) => ({ title: 'דף', intro: '', sections: [{ title: 'א', instructions: '', questions }] });

test('arithmetic answers are computed, not trusted', () => {
  assert.equal(solve('7 + 5'), '12');
  assert.equal(solve('3 × 4 ='), '12');
  assert.equal(solve('12 : 4'), '3');
  assert.equal(solve('7 : 2'), null);
  assert.equal(solve('5 : 0'), null);
  assert.equal(solve('2 + 3 + 4'), null);
  const doc = normalizeDoc(wrap([{ kind: 'math', text: 'פתור', answer: '', exercises: [{ expression: '7 + 5 = ___', answer: '13' }] }]), base)!;
  assert.deepEqual(doc.sections[0].questions[0].exercises, [{ expression: '7 + 5', answer: '12' }]);
});

test('test points always add up to 100', () => {
  for (const points of [[10, 10, 10], [1, 2, 3, 4, 5, 6, 7], [100], [33, 33, 33, 50], [0, 0, 5]]) {
    const doc = normalizeDoc(wrap(points.map((p) => ({ kind: 'open', text: 'ש', answer: 'ת', points: p }))), { ...base, type: 'test' })!;
    const all = doc.sections.flatMap((s) => s.questions.map((q) => q.points!));
    assert.equal(all.reduce((a, b) => a + b, 0), 100, String(points));
    assert.ok(all.every((p) => Number.isInteger(p) && p > 0));
  }
});

test('broken questions fall back to something printable', () => {
  const doc = normalizeDoc(wrap([
    { kind: 'choice', text: 'שאלה', answer: '', options: ['אחת'] },
    { kind: 'nonsense', text: 'שאלה', answer: '' },
    { kind: 'open', text: '', answer: '' },
    { kind: 'choice', text: 'שאלה', answer: 'ירוק', options: ['א. כחול', 'ב. ירוק'] },
  ]), base)!;
  const qs = doc.sections[0].questions;
  assert.deepEqual(qs.map((q) => q.kind), ['open', 'open', 'choice']);
  assert.deepEqual(qs[2].options, ['כחול', 'ירוק']);
  assert.equal(answerText(qs[2]), 'ב. ירוק');
});

test('empty documents are rejected', () => {
  assert.equal(normalizeDoc(null, base), null);
  assert.equal(normalizeDoc({ title: 'x' }, base), null);
  assert.equal(normalizeDoc({ title: 'x', cards: [] }, { ...base, type: 'cards' }), null);
});

test('people emoji are dropped', () => {
  assert.equal(safeEmoji('🍎'), '🍎');
  assert.equal(safeEmoji('🍎🍎'), '🍎');
  assert.equal(safeEmoji('👩‍🏫', '⭐'), '⭐');
  assert.equal(safeEmoji('💃'), '');
  assert.equal(safeEmoji('abc'), '');
});

test('matching key agrees with the printed order', () => {
  const pairs = [['גדול', 'קטן'], ['חם', 'קר'], ['יום', 'לילה'], ['רך', 'קשה']].map(([right, left]) => ({ right, left }));
  const a = shuffled(pairs, 'x');
  assert.deepEqual(a, shuffled(pairs, 'x'));
  assert.deepEqual(a.map((x) => x.from).sort(), [0, 1, 2, 3]);
  assert.ok(a.some((x, i) => x.from !== i));
});

test('image bytes never reach the text model', () => {
  const doc = normalizeDoc(wrap([{ kind: 'open', text: 'ש', answer: 'ת' }]), base)!;
  assert.ok(!JSON.stringify(docForModel({ ...doc, image: 'data:image/png;base64,AAAA' })).includes('base64'));
});

test('pagination keeps headings with their content', () => {
  assert.deepEqual(paginate([400, 400, 50, 300], [false, false, true, false], 1000), [[0, 1], [2, 3]]);
  assert.deepEqual(paginate([1500, 10], [false, false], 1000), [[0], [1]]);
  assert.deepEqual(paginate([], [], 1000), []);
});

test('the site speaks only in the masculine form', () => {
  const words = /(?<![א-ת])(מורות|גננת|גננות|לחצי(?! דקה)|בחרי|כתבי|ספרי|צרי|הכיני|שמרי|תקני|נסי|הורידי|הדפיסי|חזרי|התחילי|המשיכי|צריכה|עוזרת|העוזרת|תלמידה|ברוכה)(?![א-ת׳])/;
  // "את" is also the object marker, so it only counts before a feminine verb.
  const you = /(?<![א-ת])את (צריכה|רוצה|יכולה|מוכנה|מחפשת|מכינה)(?![א-ת])/;
  const files = ['app', 'components', 'lib'].flatMap((dir) =>
    readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f)).map((f) => join(dir, f)));
  assert.ok(files.length > 30);
  for (const file of files) {
    readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
      assert.ok(!words.test(line) && !you.test(line), `${file}:${i + 1}: ${line.trim()}`);
    });
  }
});
