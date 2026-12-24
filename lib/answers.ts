import { LETTERS, matchSeed, shuffled } from './shuffle.ts';
import type { Question } from './types.ts';

/** The answer line printed on the teacher's page. */
export function answerText(q: Question): string {
  if (q.kind === 'match' && q.pairs) {
    const left = shuffled(q.pairs, matchSeed(q.pairs));
    return q.pairs.map((p, i) => `${i + 1}–${LETTERS[left.findIndex((l) => l.from === i)]} (${p.right}: ${p.left})`).join(' · ');
  }
  if (q.kind === 'math' && q.exercises) {
    // Isolated left-to-right so "7 + 5 = 12" is not flipped inside Hebrew text.
    return q.exercises.map((e) => `\u2066${e.expression} = ${e.answer}\u2069`).join('  ·  ');
  }
  if (q.kind === 'count' && q.rows) return q.rows.map((r) => `${r.emoji} ${r.count}`).join('  ·  ');
  if (q.kind === 'choice' && q.options) {
    const i = q.options.findIndex((o) => o === q.answer);
    return i >= 0 ? `${LETTERS[i]}. ${q.answer}` : q.answer;
  }
  if (q.kind === 'trace' || q.kind === 'draw') return q.answer || 'לפי הביצוע';
  return q.answer || 'תשובה חופשית';
}
