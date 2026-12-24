import type { ReactNode } from 'react';
import { answerText } from '@/lib/answers';
import type { View } from '@/lib/client/export';
import { LETTERS, matchSeed, shuffled } from '@/lib/shuffle';
import type { Question, Section, TextDoc } from '@/lib/types';
import { Editable } from './Editable';

/** One piece of the page that must not be cut in the middle. */
export interface Block {
  key: string;
  node: ReactNode;
  /** Headings never stay alone at the bottom of a page. */
  keepWithNext?: boolean;
}

type Change = (update: (doc: TextDoc) => TextDoc) => void;

function QuestionBody({ q }: { q: Question }) {
  switch (q.kind) {
    case 'open':
      return (
        <div>
          {Array.from({ length: q.lines ?? 3 }, (_, i) => (
            <div key={i} className="h-9 border-b border-[#9aa3b5]" />
          ))}
        </div>
      );
    case 'choice':
      return (
        <div className="mt-2 grid grid-cols-2 gap-x-6 gap-y-2">
          {q.options?.map((o, i) => (
            <div key={i} className="flex items-start gap-2">
              <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border border-[#1c2a4a] text-[14px] leading-none">
                {LETTERS[i]}
              </span>
              <span className="flex-1">{o}</span>
            </div>
          ))}
        </div>
      );
    case 'truefalse':
      return (
        <div className="mt-2 flex gap-8">
          {['נכון', 'לא נכון'].map((t) => (
            <span key={t} className="flex items-center gap-2">
              <span className="size-5 rounded-[4px] border border-[#1c2a4a]" />
              {t}
            </span>
          ))}
        </div>
      );
    case 'match': {
      const pairs = q.pairs ?? [];
      const left = shuffled(pairs, matchSeed(pairs));
      return (
        <div className="mt-2 space-y-2">
          {pairs.map((p, i) => (
            <div key={i} className="flex items-center justify-between gap-24">
              <span className="flex flex-1 items-center justify-between gap-3">
                <span className="flex-1">{i + 1}. {p.right}</span>
                <span className="size-2.5 shrink-0 rounded-full bg-[#1c2a4a]" />
              </span>
              <span className="flex flex-1 items-center gap-3">
                <span className="size-2.5 shrink-0 rounded-full bg-[#1c2a4a]" />
                <span className="flex-1">{LETTERS[i]}. {left[i].item.left}</span>
              </span>
            </div>
          ))}
        </div>
      );
    }
    case 'math':
      return (
        <div className="mt-3 grid grid-cols-3 gap-x-6 gap-y-5 text-[21px]">
          {q.exercises?.map((e, i) => (
            <span key={i} dir="ltr" className="flex items-end gap-2 whitespace-nowrap">
              {e.expression} =<span className="h-6 min-w-10 flex-1 border-b border-[#1c2a4a]" />
            </span>
          ))}
        </div>
      );
    case 'count':
      return (
        <div className="mt-2 space-y-3">
          {q.rows?.map((r, i) => (
            <div key={i} className="flex items-center justify-between gap-4">
              <span className="flex flex-1 flex-wrap gap-2 text-[34px] leading-none">
                {Array.from({ length: r.count }, (_, k) => <span key={k}>{r.emoji}</span>)}
              </span>
              <span className="size-12 shrink-0 rounded-lg border-2 border-[#1c2a4a]" />
            </div>
          ))}
        </div>
      );
    case 'trace': {
      const word = q.trace ?? '';
      const size = word.length > 8 ? 52 : 72;
      const width = Math.max(90, word.length * size * 0.62 + 30);
      const times = Math.max(1, Math.floor(660 / width));
      return (
        <div className="mt-2 space-y-3">
          {[0, 1].map((row) => (
            <svg key={row} width="680" height="96" viewBox="0 0 680 96" aria-hidden className="block max-w-full">
              <line x1="0" x2="680" y1="78" y2="78" stroke="#9aa3b5" />
              <line x1="0" x2="680" y1="26" y2="26" stroke="#d5dae5" strokeDasharray="4 4" />
              {Array.from({ length: times }, (_, i) => (
                <text
                  key={i}
                  x={670 - i * (660 / times) - 330 / times}
                  y="78"
                  textAnchor="middle"
                  fontSize={size}
                  fontFamily="Assistant Variable, sans-serif"
                  fontWeight="600"
                  fill="none"
                  stroke="#5b6680"
                  strokeWidth="1.4"
                  strokeDasharray="3 3"
                >
                  {word}
                </text>
              ))}
            </svg>
          ))}
        </div>
      );
    }
    case 'draw':
      return <div className="mt-2 h-56 rounded-xl border-2 border-dashed border-[#9aa3b5]" />;
    default:
      return null;
  }
}

const cardPages = (doc: TextDoc) => {
  const pages = [];
  for (let i = 0; i < doc.cards.length; i += 8) pages.push(doc.cards.slice(i, i + 8));
  return pages;
};

export function buildBlocks(doc: TextDoc, view: View, change?: Change): Block[] {
  const blocks: Block[] = [];
  const add = (key: string, node: ReactNode, keepWithNext = false) => blocks.push({ key, node, keepWithNext });
  const patchSection = (id: string, patch: Partial<Section>) =>
    change?.((d) => ({ ...d, sections: d.sections.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));
  const patchQuestion = (id: string, patch: Partial<Question>) =>
    change?.((d) => ({
      ...d,
      sections: d.sections.map((s) => ({ ...s, questions: s.questions.map((q) => (q.id === id ? { ...q, ...patch } : q)) })),
    }));

  if (view === 'teacher') {
    add(
      'head',
      <header className="border-b-2 border-[#1c2a4a] pb-3">
        <p className="text-[15px]">{doc.type === 'test' ? 'מחוון תשובות למורה' : doc.type === 'story' ? 'כיוונים לשיחה, למורה' : 'דף תשובות למורה'}</p>
        <h1 className="font-display text-[28px] leading-tight">{doc.title}</h1>
        <p className="text-[15px]">{doc.grade}</p>
      </header>,
      true,
    );
    let n = 0;
    for (const s of doc.sections) {
      if (s.title) add(`t-${s.id}`, <h2 className="pt-5 text-[20px] font-bold">{s.title}</h2>, true);
      for (const q of s.questions) {
        n++;
        add(
          `a-${q.id}`,
          <div className="flex gap-3 pt-3 text-[16px] leading-snug">
            <span className="w-7 shrink-0 font-bold">{n}.</span>
            <span className="flex-1">
              {change && !['match', 'math', 'count', 'choice'].includes(q.kind) && q.answer ? (
                <Editable value={q.answer} label={`תשובה ${n}`} onCommit={(answer) => patchQuestion(q.id, { answer })} />
              ) : (
                answerText(q)
              )}
            </span>
            {q.points ? <span className="shrink-0 whitespace-nowrap">{q.points} נק׳</span> : null}
          </div>,
        );
      }
    }
    return blocks;
  }

  const setTitle = change && ((title: string) => change((d) => ({ ...d, title })));
  const setIntro = change && ((intro: string) => change((d) => ({ ...d, intro })));

  if (doc.type === 'cards') {
    cardPages(doc).forEach((cards, page) => {
      add(
        `cards-${page}`,
        <div>
          <div className="mb-3 h-[52px] overflow-hidden text-[14px] leading-tight">
            <h1 className="font-display text-[20px]">
              <Editable value={doc.title} label="כותרת" onCommit={setTitle} />
            </h1>
            <p>גזור בקו הרציף. קפל בקו המקווקו לכרטיסייה דו־צדדית, או גזור גם בו למשחק זיכרון.</p>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-3">
            {cards.map((c) => (
              <div key={c.id} className="flex h-[222px] border-2 border-[#1c2a4a]">
                <div className="flex w-1/2 flex-col items-center justify-center gap-2 overflow-hidden border-l-2 border-dashed border-[#9aa3b5] p-2 text-center">
                  {c.emoji && <span className="text-[50px] leading-none">{c.emoji}</span>}
                  <span className={`font-bold leading-tight ${c.front.length > 24 ? 'text-[17px]' : 'text-[24px]'}`}>{c.front}</span>
                </div>
                <div className={`flex w-1/2 items-center justify-center overflow-hidden p-2 text-center leading-tight ${c.back.length > 40 ? 'text-[15px]' : 'text-[21px]'}`}>
                  {c.back}
                </div>
              </div>
            ))}
          </div>
        </div>,
      );
    });
    return blocks;
  }

  if (doc.type !== 'story') {
    add(
      'fields',
      <div className="flex gap-6 pb-4 text-[16px]">
        <span className="flex flex-[2] items-end gap-2">שם:<span className="flex-1 border-b border-[#1c2a4a]" /></span>
        <span className="flex flex-1 items-end gap-2">תאריך:<span className="flex-1 border-b border-[#1c2a4a]" /></span>
        {doc.type === 'test' && (
          <span className="grid h-14 w-20 place-items-start rounded-lg border-2 border-[#1c2a4a] px-2 text-[13px]">ציון</span>
        )}
      </div>,
      true,
    );
  }
  add(
    'title',
    <header className="pb-3 text-center">
      <h1 className="font-display text-[34px] leading-tight">
        <Editable value={doc.title} label="כותרת" onCommit={setTitle} />
      </h1>
    </header>,
    true,
  );
  if (doc.image) {
    add(
      'image',
      // eslint-disable-next-line @next/next/no-img-element
      <img src={doc.image} alt="" className="mx-auto mb-3 h-[250px] max-w-full rounded-lg object-contain" />,
    );
  }
  if (doc.intro) {
    // Long passages (reading comprehension) may flow over a page break.
    const parts = doc.intro.split(/\n+/).filter(Boolean);
    if (parts.length === 1) {
      add('intro', <p className="pb-2 text-[18px] leading-relaxed"><Editable value={doc.intro} label="פתיחה" onCommit={setIntro} /></p>);
    } else {
      parts.forEach((t, i) =>
        add(
          `intro-${i}`,
          <p className="pb-2 text-[18px] leading-relaxed">
            <Editable value={t} label="פתיחה" onCommit={setIntro && ((v) => setIntro(parts.map((x, k) => (k === i ? v : x)).join('\n')))} />
          </p>,
        ),
      );
    }
  }
  doc.paragraphs.forEach((t, i) =>
    add(
      `p-${i}`,
      <p className="pb-4 font-story text-[20px] leading-[1.75]">
        <Editable
          value={t}
          label={`פסקה ${i + 1}`}
          onCommit={change && ((v) => change((d) => ({ ...d, paragraphs: d.paragraphs.map((x, k) => (k === i ? v : x)) })))}
        />
      </p>,
    ),
  );

  let n = 0;
  for (const s of doc.sections) {
    if (s.title || s.instructions) {
      add(
        `s-${s.id}`,
        <div className="pt-4">
          {s.title && (
            <h2 className="text-[22px] font-bold leading-tight">
              <Editable value={s.title} label="שם החלק" onCommit={change && ((title) => patchSection(s.id, { title }))} />
            </h2>
          )}
          {s.instructions && (
            <p className="text-[17px]">
              <Editable value={s.instructions} label="הוראות" onCommit={change && ((instructions) => patchSection(s.id, { instructions }))} />
            </p>
          )}
        </div>,
        true,
      );
    }
    for (const q of s.questions) {
      n++;
      add(
        `q-${q.id}`,
        <div className="flex gap-3 pt-5 text-[18px] leading-snug">
          <span className="w-7 shrink-0 font-bold">{n}.</span>
          <div className="min-w-0 flex-1">
            <div className="flex justify-between gap-3">
              <span className="font-semibold">
                <Editable value={q.text} label={`שאלה ${n}`} onCommit={change && ((t) => patchQuestion(q.id, { text: t }))} />
              </span>
              {q.points ? <span className="shrink-0 whitespace-nowrap text-[14px]">({q.points} נק׳)</span> : null}
            </div>
            <QuestionBody q={q} />
          </div>
        </div>,
      );
    }
  }
  return blocks;
}
