'use client';
import { Check, FileDown, FileText, Flag, Pencil, Printer, RotateCw, SearchCheck, Undo2 } from 'lucide-react';
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { checkDoc, createDoc, createImage, editDoc, illustrate, messageOf, reportContent } from '@/lib/client/api';
import { download, exportPdf, exportWord, fileName, type View } from '@/lib/client/export';
import type { Workspace } from '@/lib/client/workspace';
import { docForModel } from '@/lib/normalize';
import type { AnyDoc, ImageDoc, QualityReport, TextDoc } from '@/lib/types';
import { Sheet } from './sheet/Sheet';

export interface StudioHandle {
  exportAs(format: 'pdf' | 'word' | 'print'): Promise<void>;
}

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

export function Studio({ ws, busy, handle }: { ws: Workspace; busy?: string | null; handle?: Ref<StudioHandle> }) {
  const [view, setView] = useState<View>('student');
  const [working, setWorking] = useState<string | null>(null);
  const [panel, setPanel] = useState<'fix' | 'report' | null>(null);
  const [text, setText] = useState('');
  const [report, setReport] = useState<QualityReport | null>(null);
  const [notice, setNotice] = useState<{ text: string; bad?: boolean } | null>(null);
  const pages = useRef<HTMLDivElement>(null);
  const record = ws.record;
  const doc = record?.doc;
  const id = record?.id;
  const { change, current } = ws;

  useEffect(() => {
    setView('student');
    setReport(null);
    setPanel(null);
    setNotice(null);
  }, [id]);

  const changeText = useCallback(
    (update: (d: TextDoc) => TextDoc) => change((d) => (d.type === 'image' ? d : update(d))),
    [change],
  );

  const exportAs = useCallback(
    async (format: 'pdf' | 'word' | 'print') => {
      const now = current()?.doc;
      if (!now) throw new Error('אין עדיין מה להוריד.');
      if (format === 'print') {
        await document.fonts.ready;
        await nextFrame();
        window.print();
      } else if (format === 'pdf') {
        await exportPdf([...(pages.current?.querySelectorAll<HTMLElement>('.sheet-page') ?? [])], fileName(now, view));
      } else if (now.type === 'image') {
        throw new Error('תמונה מורידים כקובץ תמונה או כ־PDF.');
      } else {
        await exportWord(now, view);
      }
    },
    [current, view],
  );
  useImperativeHandle(handle, () => ({ exportAs }), [exportAs]);

  if (!doc || !record) return null;

  /** Runs one job at a time, and drops its result if another document was opened meanwhile. */
  async function run(label: string, job: (still: () => boolean) => Promise<string | void>) {
    if (working) return;
    setWorking(label);
    setNotice(null);
    const still = () => current()?.id === id;
    try {
      const message = await job(still);
      if (message && still()) setNotice({ text: message });
    } catch (e) {
      if (still()) setNotice({ text: messageOf(e), bad: true });
    } finally {
      setWorking(null);
    }
  }

  const applyFix = (instruction: string) =>
    run('מתקן', async (still) => {
      const before = current()!.doc;
      const next: AnyDoc =
        before.type === 'image'
          ? { ...before, image: await createImage(instruction, before.style, '4:3', before.image) }
          : await editDoc(before, instruction);
      if (!still()) return;
      change(() => next);
      setPanel(null);
      setText('');
      setReport(null);
      return 'תיקנתי. לא התכוונת לזה? אפשר לבטל את השינוי.';
    });

  const again = () =>
    run('מכין גרסה חדשה', async (still) => {
      const before = current()!.doc;
      let next: AnyDoc;
      if (before.type === 'image') {
        next = { ...before, image: await createImage(before.prompt, before.style) };
      } else {
        const questions = before.sections.reduce((n, s) => n + s.questions.length, 0);
        const count = before.type === 'cards' ? before.cards.length : before.type === 'story' ? before.paragraphs.length : questions;
        next = await createDoc({
          tool: before.type,
          grade: before.grade,
          topic: `${before.topic}\n(המורה ביקש גרסה אחרת, שונה מ"${before.title}")`.slice(0, 1000),
          count,
        });
        next = { ...next, topic: before.topic, image: before.image };
      }
      if (!still()) return;
      change(() => next);
      setReport(null);
      return 'הנה גרסה חדשה. אפשר לחזור לקודמת עם "בטל שינוי".';
    });

  const addPicture = () =>
    run('מצייר איור', async (still) => {
      const image = await illustrate(current()!.doc as TextDoc);
      if (still()) changeText((d) => ({ ...d, image }));
    });

  const label = working ?? busy;
  const hasAnswers = doc.type !== 'image' && doc.type !== 'cards' && doc.sections.length > 0;

  return (
    <div className="print-path grid items-start gap-5 lg:grid-cols-[19rem_minmax(0,1fr)]">
      <aside className="no-print flex flex-col gap-3 lg:sticky lg:top-3">
        <div className="grid grid-cols-3 gap-2 lg:grid-cols-1">
          <button
            type="button"
            data-tour="save"
            className="btn btn-main px-2"
            onClick={() =>
              void run('שומר', async () =>
                (await ws.save())
                  ? 'נשמר בתיקייה שלך, במכשיר הזה.'
                  : 'הדפדפן חוסם שמירה במכשיר. הורד את הקובץ כדי שלא יאבד.',
              )
            }
            disabled={Boolean(label)}
          >
            <Check size={22} aria-hidden />
            {record.saved ? 'שמור שוב' : 'מעולה, שמור'}
          </button>
          <button type="button" data-tour="fix" className="btn px-2" aria-expanded={panel === 'fix'} onClick={() => setPanel(panel === 'fix' ? null : 'fix')} disabled={Boolean(label)}>
            <Pencil size={20} aria-hidden />
            תקן לי…
          </button>
          <button type="button" className="btn px-2" onClick={() => void again()} disabled={Boolean(label)}>
            <RotateCw size={20} aria-hidden />
            נסה שוב
          </button>
        </div>

        {panel && (
          <form
            className="rounded-xl border-2 border-ink bg-paper p-3"
            onSubmit={(e) => {
              e.preventDefault();
              const value = text.trim();
              if (!value) return;
              if (panel === 'fix') void applyFix(value);
              else
                void run('שולח', async () => {
                  await reportContent(value, doc.title, doc.type === 'image' ? doc.prompt : JSON.stringify(docForModel(doc)));
                  setPanel(null);
                  setText('');
                  return 'תודה, הדיווח נשלח למנהל האתר.';
                });
            }}
          >
            <label className="block font-bold" htmlFor="panel-text">{panel === 'fix' ? 'מה לשנות?' : 'מה לא מתאים כאן?'}</label>
            <textarea
              id="panel-text"
              className="field mt-2"
              rows={3}
              maxLength={panel === 'fix' ? 2000 : 1000}
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={panel === 'fix' ? (doc.type === 'image' ? 'למשל: תוסיף עץ ברקע' : 'למשל: תוסיף עוד 3 שאלות קלות') : undefined}
            />
            <button type="submit" className="btn btn-main mt-2 w-full" disabled={!text.trim() || Boolean(label)}>
              {panel === 'fix' ? 'תקן' : 'שלח דיווח'}
            </button>
          </form>
        )}

        <div aria-live="polite">
          {label ? (
            <p aria-busy="true" className="rounded-xl border-2 border-ink bg-paper px-4 py-3 font-bold">
              <span className="writing px-1">{label}…</span>
            </p>
          ) : notice ? (
            <p className={`rounded-xl border-2 bg-paper px-4 py-3 ${notice.bad ? 'border-margin' : 'border-ink'}`}>{notice.text}</p>
          ) : null}
        </div>

        {ws.canUndo && (
          <button type="button" data-tour="undo" className="btn" onClick={ws.undo} disabled={Boolean(label)}>
            <Undo2 size={20} aria-hidden />
            בטל שינוי
          </button>
        )}

        {report && (
          <section className="rounded-xl border-2 border-ink bg-paper p-4">
            <h2 className="font-display text-xl">{report.ok ? 'הכול נראה תקין' : 'מה כדאי לתקן'}</h2>
            {report.ok ? (
              <p>לא מצאתי טעויות. כדאי בכל זאת לעבור על הדף לפני ההדפסה.</p>
            ) : (
              <>
                <ul className="mt-1 space-y-2">
                  {report.issues.map((i, n) => (
                    <li key={n} className="leading-snug"><b>{i.where}:</b> {i.problem}</li>
                  ))}
                </ul>
                <button
                  type="button"
                  className="btn btn-main mt-3 w-full"
                  disabled={Boolean(label)}
                  onClick={() => void applyFix(`תקן את הבעיות האלה:\n${report.issues.map((i) => `${i.where}: ${i.problem}. ${i.fix}`).join('\n')}`.slice(0, 2000))}
                >
                  תקן הכול
                </button>
              </>
            )}
          </section>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button type="button" data-tour="pdf" className="btn px-2" disabled={Boolean(label)} onClick={() => void run('מכין קובץ', () => exportAs('pdf'))}>
            <FileDown size={20} aria-hidden />
            הורד PDF
          </button>
          <button type="button" data-tour="print" className="btn px-2" disabled={Boolean(label)} onClick={() => void exportAs('print')}>
            <Printer size={20} aria-hidden />
            הדפס
          </button>
          {doc.type === 'image' ? (
            <button type="button" className="btn col-span-2 px-2" disabled={Boolean(label)} onClick={() => download(doc.image, `${fileName(doc)}.${doc.image.startsWith('data:image/png') ? 'png' : 'jpg'}`)}>
              <FileDown size={20} aria-hidden />
              הורד כתמונה
            </button>
          ) : (
            <>
              <button type="button" data-tour="word" className="btn px-2" disabled={Boolean(label)} onClick={() => void run('מכין קובץ', () => exportAs('word'))}>
                <FileText size={20} aria-hidden />
                הורד וורד
              </button>
              <button
                type="button"
                className="btn px-2"
                disabled={Boolean(label)}
                onClick={() =>
                  void run('בודק', async (still) => {
                    const result = await checkDoc(current()!.doc as TextDoc);
                    if (still()) setReport(result);
                  })
                }
              >
                <SearchCheck size={20} aria-hidden />
                בדוק טעויות
              </button>
            </>
          )}
        </div>
        <div className="grid auto-cols-fr grid-flow-col lg:grid-flow-row">
        {(doc.type === 'worksheet' || doc.type === 'test' || doc.type === 'story') && (
          <button
            type="button"
            className="btn btn-quiet text-base font-semibold"
            disabled={Boolean(label)}
            onClick={() => (doc.image ? changeText((d) => ({ ...d, image: undefined })) : void addPicture())}
          >
            {doc.image ? 'הסר את האיור' : 'הוסף איור'}
          </button>
        )}
        <button type="button" className="btn btn-quiet text-base font-semibold" onClick={() => setPanel(panel === 'report' ? null : 'report')}>
          <Flag size={18} aria-hidden />
          דווח על תוכן לא מתאים
        </button>
        </div>
      </aside>

      <div className="print-path min-w-0">
        {hasAnswers && (
          <div data-tour="answers" className="no-print mb-3 flex gap-2" role="group" aria-label="איזה דף להציג">
            {(['student', 'teacher'] as const).map((v) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={`btn ${view === v ? 'btn-main' : ''}`}>
                {v === 'student' ? 'דף לתלמיד' : 'תשובות למורה'}
              </button>
            ))}
          </div>
        )}
        <div data-tour="page" className="print-path">
          {doc.type === 'image' ? (
            <ImagePage doc={doc} pagesRef={pages} />
          ) : (
            <Sheet doc={doc} view={hasAnswers ? view : 'student'} onChange={changeText} pagesRef={pages} />
          )}
        </div>
      </div>
    </div>
  );
}

function ImagePage({ doc, pagesRef }: { doc: ImageDoc; pagesRef: Ref<HTMLDivElement> }) {
  return (
    <div className="sheet-frame">
      <div className="sheet-fit">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={doc.image} alt={doc.title} className="no-print block w-full rounded-lg bg-white shadow-lg" />
        {/* The printable A4 page, kept off screen. */}
        <div ref={pagesRef} className="sheet-pages print-only">
          <article className="sheet-page grid place-items-center" style={{ width: 794, height: 1123 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={doc.image} alt="" style={{ maxWidth: 700, maxHeight: 1020 }} />
          </article>
        </div>
      </div>
    </div>
  );
}
