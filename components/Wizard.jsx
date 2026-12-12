'use client';
import Icon from '@/components/Icon';
import { useState } from 'react';
import Link from 'next/link';
import Dictation from './Dictation';
import Loading from './Loading';
import DocumentStudio from './DocumentStudio';
import ImageStudio from './ImageStudio';
import VideoStudio from './VideoStudio';
import { api } from '@/lib/api';
import { getTool } from '@/lib/tools';

function defaults(tool) {
  const v = {};
  for (const s of tool.steps) if (s.default !== undefined) v[s.id] = s.default;
  return v;
}

export default function Wizard({ toolId }) {
  const tool = getTool(toolId);
  const [step, setStep] = useState(0);
  const [values, setValues] = useState(() => defaults(tool));
  const [phase, setPhase] = useState('ask'); // ask | working | done
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [seconds, setSeconds] = useState(null);

  const steps = tool.steps;
  const current = steps[step];
  const value = values[current?.id];
  const canNext = current?.optional || (current?.type === 'multi' ? value?.length > 0 : value !== undefined && value !== '');
  const isLast = step === steps.length - 1;

  function set(id, v) {
    setValues((vals) => ({ ...vals, [id]: v }));
  }

  function next() {
    if (!canNext) return;
    if (isLast) create();
    else setStep(step + 1);
  }

  function restart() {
    setPhase('ask');
    setStep(0);
    setResult(null);
    setError('');
  }

  async function create() {
    setPhase('working');
    setError('');
    setSeconds(null);
    try {
      const params = { ...values, ...(tool.fixed || {}) };
      if (tool.kind === 'document') {
        const doc = await api.createDocument({ ...params, kind: tool.id });
        setResult({ doc });
      } else if (tool.kind === 'image') {
        const image = await api.image(params);
        setResult({ ...params, image });
      } else if (tool.kind === 'video') {
        setSeconds(0);
        const video = await api.video(params, setSeconds);
        setResult({ ...params, video });
      }
      setPhase('done');
    } catch (e) {
      setError(e.message);
      setPhase('ask');
    }
  }

  if (phase === 'working') {
    const msgs =
      tool.kind === 'video'
        ? ['מכינה את הסרטון…', 'סרטון לוקח 1–3 דקות…', 'מצלמת סצנה אחרי סצנה…', 'כמעט מוכן…']
        : tool.kind === 'image'
          ? ['מציירת…', 'בוחרת צבעים…', 'עוד רגע…']
          : undefined;
    return (
      <div className="card mx-auto max-w-2xl">
        <Loading messages={msgs} seconds={seconds} />
      </div>
    );
  }

  if (phase === 'done' && result) {
    return (
      <div>
        <div className="no-print mb-4 flex items-center justify-between">
          <h1 className="flex items-center gap-3 text-2xl font-extrabold">
            <span className={`flex h-11 w-11 items-center justify-center rounded-2xl border-2 ${tool.color}`}>
              <Icon name={tool.icon} size={24} />
            </span>
            {tool.title} — מוכן!
          </h1>
        </div>
        {tool.kind === 'document' ? <DocumentStudio initialDoc={result.doc} onRetry={restart} /> : null}
        {tool.kind === 'image' ? <ImageStudio initial={result} onRetry={restart} /> : null}
        {tool.kind === 'video' ? <VideoStudio initial={result} onRetry={restart} /> : null}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center gap-3">
        <span className={`flex h-14 w-14 items-center justify-center rounded-2xl border-2 ${tool.color}`}>
          <Icon name={tool.icon} size={32} />
        </span>
        <h1 className="text-3xl font-extrabold">{tool.title}</h1>
      </div>

      {/* Progress */}
      <div data-tour="progress" className="mb-6">
        <div className="mb-1 text-gray-600">
          שאלה {step + 1} מתוך {steps.length}
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-orange-100">
          <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
        </div>
      </div>

      {error ? <div className="mb-4 flex items-start gap-2 rounded-2xl bg-red-50 px-4 py-3 text-lg text-red-800"><Icon name="TriangleExclamationPoint" /> {error}</div> : null}

      <div data-tour="question" className="card p-6 sm:p-8">
        <h2 className="mb-5 text-2xl font-bold">{current.question}</h2>

        {current.type === 'choice' ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {current.options.map((o) => (
              <button
                key={String(o.value)}
                onClick={() => {
                  set(current.id, o.value);
                }}
                onDoubleClick={next}
                className={`flex items-center justify-center gap-2 rounded-2xl border-2 px-4 py-4 text-xl font-bold transition ${
                  value === o.value ? 'border-brand-500 bg-orange-50 text-brand-700 shadow' : 'border-gray-200 bg-white hover:border-orange-300'
                }`}
              >
                {o.icon ? <Icon name={o.icon} size={26} /> : null}
                {o.label}
              </button>
            ))}
          </div>
        ) : null}

        {current.type === 'multi' ? (
          <>
            <p className="mb-3 text-gray-600">אפשר לבחור כמה. לחיצה נוספת מבטלת.</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {current.options.map((o) => {
                const on = (value || []).includes(o.value);
                return (
                  <button
                    key={o.value}
                    onClick={() => set(current.id, on ? value.filter((x) => x !== o.value) : [...(value || []), o.value])}
                    className={`flex items-center gap-3 rounded-2xl border-2 px-4 py-3 text-right text-lg font-bold transition ${
                      on ? 'border-brand-500 bg-orange-50 text-brand-700' : 'border-gray-200 bg-white hover:border-orange-300'
                    }`}
                  >
                    <Icon name={on ? 'SquareCheckBig' : 'Square'} size={26} />
                    <Icon name={o.icon} size={26} />
                    {o.label}
                  </button>
                );
              })}
            </div>
          </>
        ) : null}

        {current.type === 'text' ? (
          <div className="space-y-4">
            <textarea
              autoFocus
              rows={3}
              className="w-full rounded-2xl border-2 border-gray-200 p-4 text-xl focus:border-brand-500 focus:outline-none"
              placeholder={current.placeholder}
              value={value || ''}
              onChange={(e) => set(current.id, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  next();
                }
              }}
            />
            <div className="flex flex-wrap items-center gap-2">
              <Dictation onText={(t) => set(current.id, value ? `${value} ${t}` : t)} />
              {current.examples?.length ? <span className="text-gray-500">או לבחור רעיון:</span> : null}
              {current.examples?.map((ex) => (
                <button
                  key={ex}
                  onClick={() => set(current.id, current.optional && value ? `${value}, ${ex}` : ex)}
                  className="rounded-full border-2 border-orange-200 bg-white px-4 py-1.5 hover:bg-orange-50"
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      <div className="mt-6 flex items-center justify-between gap-3">
        {step > 0 ? (
          <button className="btn-secondary" onClick={() => setStep(step - 1)}>
            <Icon name="ArrowRight" /> חזרה
          </button>
        ) : (
          <Link href="/" className="btn-secondary">
            <Icon name="ArrowRight" /> לדף הבית
          </Link>
        )}
        <button data-tour="next" className="btn-primary !px-10 !py-4 !text-xl" onClick={next} disabled={!canNext}>
          {isLast ? <><Icon name="Sparkles" /> צרי לי {tool.title}!</> : <>{current.optional && !value ? 'דלגי' : 'הבא'} <Icon name="ArrowLeft" /></>}
        </button>
      </div>
    </div>
  );
}
