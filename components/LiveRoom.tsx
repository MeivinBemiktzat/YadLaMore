'use client';
import type { FunctionCall } from '@google/genai';
import { Mic, Pause, PhoneOff } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { isPointId } from '@/lib/agent-tools';
import { checkDoc, createDoc, createImage, createImageDoc, editDoc, illustrate, messageOf } from '@/lib/client/api';
import type { LiveSession, LiveState } from '@/lib/client/live-session';
import { pointAt } from '@/lib/client/tour';
import { useWorkspace } from '@/lib/client/workspace';
import { docForModel } from '@/lib/normalize';
import type { AnyDoc, ImageStyle, TextDoc, TextToolId } from '@/lib/types';
import { Studio, type StudioHandle } from './Studio';

type Line = { who: 'user' | 'agent'; text: string };

const STATUS: Record<LiveState, string> = {
  idle: 'מוכן כשאתה מוכן',
  connecting: 'מתחבר…',
  listening: 'אני מקשיב',
  speaking: 'מדבר',
  paused: 'השיחה בהשהיה',
};

const CREATE: Record<string, TextToolId> = {
  create_worksheet: 'worksheet',
  create_test: 'test',
  create_cards: 'cards',
  create_story: 'story',
};

const describe = (doc: AnyDoc) => (doc.type === 'image' ? { type: 'image', description: doc.prompt, style: doc.style } : { type: doc.type, grade: doc.grade, ...docForModel(doc) });

export function LiveRoom() {
  const ws = useWorkspace();
  const studio = useRef<StudioHandle>(null);
  const [state, setState] = useState<LiveState>('idle');
  const [lines, setLines] = useState<Line[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [question, setQuestion] = useState<string | null>(null);
  const [minutes, setMinutes] = useState<{ used: number; max: number } | null>(null);
  const live = useRef<LiveSession | null>(null);
  const meter = useRef<HTMLSpanElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const turnOpen = useRef<Line['who'] | null>(null);
  const working = useRef(false);

  useEffect(() => () => live.current?.stop(), []);
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [lines]);

  /** One long job at a time, with its label on the screen. */
  async function job<T>(label: string, work: () => Promise<T>): Promise<T> {
    if (working.current) throw new Error('עדיין עובד על הפעולה הקודמת. חכה שהיא תסתיים.');
    working.current = true;
    setBusy(label);
    try {
      return await work();
    } finally {
      working.current = false;
      setBusy(null);
    }
  }

  const table = () => {
    const record = ws.current();
    if (!record) throw new Error('עדיין אין שום דף על המסך.');
    return record;
  };

  function picture(id: string) {
    return job('מצייר איור לדף', async () => {
      const doc = ws.current()?.doc as TextDoc;
      const image = await illustrate(doc);
      if (ws.current()?.id === id) ws.change((d) => (d.type === 'image' ? d : { ...d, image }));
    });
  }

  async function tool(call: FunctionCall): Promise<Record<string, unknown>> {
    const a = (call.args ?? {}) as Record<string, unknown>;
    const s = (key: string) => (typeof a[key] === 'string' ? (a[key] as string) : '');
    const name = call.name ?? '';

    if (Object.hasOwn(CREATE, name)) {
      const type = CREATE[name];
      const doc = await job('מכין את הדף', () =>
        createDoc({ tool: type, topic: s('topic'), grade: s('grade'), kind: s('kind'), difficulty: s('difficulty'), count: Number(a.count) || undefined }),
      );
      await ws.start(doc);
      const id = ws.current()!.id;
      if (a.with_image === true) {
        // The page is already usable; the drawing joins it when it is ready.
        picture(id).then(
          () => live.current?.tell('[מערכת] האיור נוסף לדף.'),
          (e) => live.current?.tell(`[מערכת] האיור לא הצליח: ${messageOf(e)}`),
        );
      }
      return { status: 'הדף מוצג על המסך', document: describe(doc) };
    }

    switch (name) {
      case 'generate_image': {
        const style: ImageStyle = a.style === 'coloring' || a.style === 'photo' ? a.style : 'color';
        const now = ws.current();
        if (a.as_illustration === true && now && now.doc.type !== 'image') {
          const image = await job('מצייר', () => createImage(s('description'), style, '16:9'));
          if (ws.current()?.id === now.id) ws.change((d) => (d.type === 'image' ? d : { ...d, image }));
          return { status: 'האיור נוסף לדף שעל המסך' };
        }
        await ws.start(await job('מצייר', () => createImageDoc(s('description'), style)));
        return { status: 'התמונה מוצגת על המסך' };
      }
      case 'edit_document': {
        const { id, doc } = table();
        const instruction = s('instruction');
        const next = await job('מתקן', async (): Promise<AnyDoc> =>
          doc.type === 'image'
            ? { ...doc, image: await createImage(instruction, doc.style, '4:3', doc.image) }
            : editDoc(doc, instruction),
        );
        if (ws.current()?.id !== id) return { error: 'בינתיים נפתח דף אחר, והשינוי לא בוצע.' };
        ws.change(() => next);
        return { status: 'השינוי מוצג על המסך', document: describe(next) };
      }
      case 'check_quality': {
        const { doc } = table();
        if (doc.type === 'image') return { ok: true, issues: [] };
        return { ...(await job('בודק את הדף', () => checkDoc(doc))) };
      }
      case 'view_document':
        return { document: describe(table().doc) };
      case 'ask_confirmation':
        setQuestion(s('question'));
        return { status: 'השאלה מוצגת. חכה לתשובה.' };
      case 'highlight_element': {
        const id = s('id');
        if (isPointId(id) && pointAt(id, s('text'))) return { status: 'הכפתור מודגש על המסך' };
        return { error: 'הכפתור לא מוצג כרגע על המסך.' };
      }
      case 'export': {
        table();
        const format = s('format') === 'word' ? 'word' : s('format') === 'print' ? 'print' : 'pdf';
        if (format === 'print') {
          // The print window freezes the page, so answer the assistant first.
          setTimeout(() => void studio.current?.exportAs('print'), 400);
          return { status: 'חלון ההדפסה נפתח' };
        }
        await job('מכין קובץ', async () => studio.current?.exportAs(format));
        return { status: 'הקובץ ירד למכשיר' };
      }
      case 'save_to_folder':
        table();
        return (await ws.save()) ? { status: 'נשמר בתיקייה' } : { error: 'הדפדפן חוסם שמירה. הצע להוריד את הקובץ במקום.' };
      default:
        return { error: 'פעולה לא מוכרת' };
    }
  }

  // The session outlives renders; it always reaches the latest `tool`.
  const latestTool = useRef(tool);
  latestTool.current = tool;

  async function begin() {
    setError('');
    if (!live.current) {
      const { LiveSession } = await import('@/lib/client/live-session');
      live.current ??= new LiveSession({
        state: setState,
        level: (level) => meter.current?.style.setProperty('--level', String(Math.min(1, level * 8))),
        words: (who, text) => {
          const fresh = turnOpen.current !== who;
          turnOpen.current = who;
          setLines((all) =>
            fresh || !all.length
              ? [...all.slice(-60), { who, text: text.trimStart() }]
              : [...all.slice(0, -1), { who, text: all[all.length - 1].text + text }],
          );
        },
        turnEnd: () => (turnOpen.current = null),
        tool: (call) => latestTool.current(call),
        ended: setError,
        minutes: (used, max) => setMinutes({ used, max }),
      });
    }
    try {
      await live.current.start();
    } catch (e) {
      setError(messageOf(e));
    }
  }

  function reply(yes: boolean) {
    live.current?.tell(`המשתמש לחץ על "${yes ? 'כן' : 'לא'}" בתשובה לשאלה: ${question}`);
    setQuestion(null);
  }

  const on = state === 'connecting' || state === 'listening' || state === 'speaking';

  return (
    <>
      <section className="no-print mb-5 grid gap-5 rounded-2xl border-2 border-board-deep bg-board p-5 text-white md:grid-cols-[auto_minmax(0,1fr)] md:items-center">
        <div className="flex items-center gap-4 md:flex-col md:text-center">
          <span className="relative grid size-24 shrink-0 place-items-center">
            <span ref={meter} aria-hidden className={`voice-ring absolute inset-3 rounded-full ${on ? 'bg-white/30' : ''}`} />
            <button
              type="button"
              data-tour="talk-start"
              onClick={() => void begin()}
              disabled={on}
              aria-label={state === 'paused' ? 'המשך את השיחה' : 'התחל לדבר'}
              className="relative grid size-18 place-items-center rounded-full bg-marker text-ink disabled:opacity-100"
            >
              <Mic size={34} aria-hidden />
            </button>
          </span>
          <div>
            <p role="status" className="font-display text-xl leading-tight">{STATUS[state]}</p>
            {on && minutes && <p className="tabular-nums">{minutes.used} מתוך {minutes.max} דקות</p>}
          </div>
        </div>

        <div className="min-w-0">
          {lines.length ? (
            <div ref={log} tabIndex={0} aria-label="מה נאמר בשיחה" className="max-h-44 space-y-2 overflow-y-auto pe-2">
              {lines.map((l, i) => (
                <p key={i} className="leading-snug">
                  <b className={l.who === 'agent' ? 'text-marker' : ''}>{l.who === 'agent' ? 'העוזר' : 'אתה'}:</b> {l.text}
                </p>
              ))}
            </div>
          ) : (
            <div>
              <h1 className="font-display text-3xl leading-tight">ספר לי מה אתה צריך</h1>
              <p className="mt-2 max-w-xl text-lg leading-snug">
                לחץ על המיקרופון ודבר רגיל. למשל: &quot;אני צריך דף עבודה לכיתה ב׳ על חיבור עד 20, עם איור&quot;.
              </p>
            </div>
          )}
          {question && (
            <div role="alertdialog" aria-label={question} className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-paper p-3 text-ink">
              <p className="flex-1 text-lg font-bold">{question}</p>
              <button type="button" className="btn btn-main px-7" onClick={() => reply(true)}>כן</button>
              <button type="button" className="btn px-7" onClick={() => reply(false)}>לא</button>
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            {!on && (
              <button type="button" className="btn border-transparent" onClick={() => void begin()}>
                <Mic size={20} aria-hidden />
                {state === 'paused' ? 'המשך את השיחה' : 'התחל לדבר'}
              </button>
            )}
            {on && (
              <button type="button" data-tour="pause" className="btn border-transparent" onClick={() => live.current?.pause()}>
                <Pause size={20} aria-hidden />
                השהה
              </button>
            )}
            {(on || state === 'paused') && (
              <button
                type="button"
                className="btn border-white bg-transparent text-white hover:bg-board-deep!"
                onClick={() => {
                  live.current?.stop();
                  setQuestion(null);
                }}
              >
                <PhoneOff size={20} aria-hidden />
                סיים שיחה
              </button>
            )}
          </div>
        </div>
      </section>

      {error && (
        <p role="alert" className="no-print mb-5 rounded-xl border-2 border-margin bg-paper px-4 py-3">
          {error} <Link href="/" className="font-bold underline">הכן בלחיצות</Link>
        </p>
      )}

      {ws.record ? (
        <Studio ws={ws} busy={busy} handle={studio} />
      ) : (
        <div data-tour="page" className="notebook min-h-64 py-8 pe-6" aria-busy={Boolean(busy)}>
          <p className="text-xl leading-8">
            {busy ? <span className="writing px-1 font-bold">{busy}…</span> : 'הדף שלך יופיע כאן.'}
          </p>
        </div>
      )}
    </>
  );
}
