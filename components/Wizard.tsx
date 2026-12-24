'use client';
import { ArrowRight } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { createDoc, createImageDoc, messageOf } from '@/lib/client/api';
import { draft, putDoc, remember } from '@/lib/client/store';
import { TOOLS, topicIdeas, type Step } from '@/lib/tools';
import type { ImageStyle, ToolId } from '@/lib/types';
import { Working } from './Working';

type Answers = Partial<Record<Step['key'], string>>;

export function Wizard({ tool }: { tool: ToolId }) {
  const router = useRouter();
  const { steps, action, name, working } = TOOLS[tool];
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [topic, setTopic] = useState('');
  const [state, setState] = useState<'asking' | 'working' | 'failed'>('asking');
  const [error, setError] = useState('');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const alive = useRef(true);
  const step = steps[index];
  const last = index === steps.length - 1;

  useEffect(() => {
    alive.current = true;
    const grade = remember('grade');
    if (grade) setAnswers((a) => ({ grade, ...a }));
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    if (index) headingRef.current?.focus();
  }, [index]);

  async function create(final: Answers) {
    setState('working');
    setError('');
    try {
      const doc =
        tool === 'image'
          ? await createImageDoc(final.topic!, (final.style ?? 'color') as ImageStyle)
          : await createDoc({
              tool,
              grade: final.grade!,
              topic: final.topic!,
              kind: final.kind,
              difficulty: final.difficulty,
              count: Number(final.count) || undefined,
            });
      const record = draft(doc);
      await putDoc(record);
      if (!alive.current) return;
      router.push(`/studio?id=${record.id}${final.picture === 'yes' ? '&picture=1' : ''}`);
    } catch (e) {
      if (!alive.current) return;
      setError(messageOf(e));
      setState('failed');
    }
  }

  function answer(value: string) {
    const next = { ...answers, [step.key]: value };
    setAnswers(next);
    if (step.key === 'grade') remember('grade', value);
    if (last) void create(next);
    else setIndex(index + 1);
  }

  if (state === 'working') {
    return (
      <main className="mx-auto max-w-2xl px-3 py-6">
        <Working steps={working} note={tool === 'image' ? 'זה לוקח בערך חצי דקה.' : 'זה לוקח בין עשר שניות לחצי דקה.'} />
      </main>
    );
  }

  if (state === 'failed') {
    return (
      <main className="mx-auto max-w-2xl px-3 py-6">
        <div className="notebook py-8 pe-6" role="alert">
          <h1 className="font-display text-3xl leading-[4rem]">זה לא הצליח הפעם</h1>
          <p className="text-xl leading-8">{error}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button type="button" className="btn btn-main" onClick={() => void create(answers)}>נסה שוב</button>
            <button type="button" className="btn" onClick={() => setState('asking')}>שנה את התשובות</button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-3 py-4 sm:py-6">
      <div className="flex items-center justify-between gap-4 pb-3">
        <button
          type="button"
          data-tour="back"
          className="btn btn-quiet px-2"
          onClick={() => (index ? setIndex(index - 1) : router.push('/'))}
        >
          <ArrowRight size={22} aria-hidden />
          חזור
        </button>
        <p className="font-semibold">{name}: שאלה {index + 1} מתוך {steps.length}</p>
      </div>
      <div className="notebook py-8 pe-4 sm:pe-8">
        <div data-tour="question">
          <h1 ref={headingRef} tabIndex={-1} className="font-display text-4xl leading-[4rem] outline-none">{step.question}</h1>
          {step.hint && <p className="text-lg leading-8">{step.hint}</p>}
        </div>
        <div data-tour="answer" className="mt-4">
          {step.choices ? (
            <div className={`grid gap-3 ${step.choices.length > 6 ? 'grid-cols-2 sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
              {step.choices.map((c) => (
                <button key={c.value} type="button" className="choice" aria-pressed={answers[step.key] === c.value} onClick={() => answer(c.value)}>
                  <span className="text-xl font-bold leading-tight">{c.label}</span>
                  {c.hint && <span className="leading-snug">{c.hint}</span>}
                </button>
              ))}
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (topic.trim()) answer(topic.trim());
              }}
            >
              <textarea
                className="field"
                rows={3}
                maxLength={1000}
                value={topic}
                autoFocus
                aria-label={step.question}
                placeholder={step.placeholder}
                onChange={(e) => setTopic(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
              />
              <div className="mt-3 flex flex-wrap gap-2" aria-label="הצעות">
                {topicIdeas(tool, answers.grade ?? '').map((idea) => (
                  <button key={idea} type="button" className="btn min-h-11 border-rule font-semibold" onClick={() => setTopic(idea)}>{idea}</button>
                ))}
              </div>
              <button type="submit" className="btn btn-main mt-6 min-h-14 px-8 text-xl" disabled={!topic.trim()}>
                {last ? action : 'המשך'}
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
