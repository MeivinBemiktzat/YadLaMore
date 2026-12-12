'use client';
import Icon from '@/components/Icon';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import DocumentView from './DocumentView';
import Dictation from './Dictation';
import Loading from './Loading';
import { api } from '@/lib/api';
import { saveItem, stash } from '@/lib/storage';
import { printDocument, downloadWord } from '@/lib/exportDoc';

const QUICK_FIXES = ['יותר קל', 'יותר קשה', 'עוד 3 שאלות', 'פחות שאלות', 'להוסיף ניקוד', 'משפטים קצרים יותר', 'להוסיף אימוג׳י'];

export default function DocumentStudio({ initialDoc, savedId, onRetry }) {
  const router = useRouter();
  const [doc, setDoc] = useState(initialDoc);
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  const [fixOpen, setFixOpen] = useState(false);
  const [instruction, setInstruction] = useState('');
  const [showAnswers, setShowAnswers] = useState(false);
  const [check, setCheck] = useState(null);
  const [saved, setSaved] = useState(savedId || null);
  const [toast, setToast] = useState('');
  const paperRef = useRef(null);

  const hasAnswers = ['test', 'worksheet', 'cards'].includes(doc.kind);

  function flash(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  }

  async function run(label, fn) {
    setBusy(label);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  }

  const applyFix = (text) =>
    run('מתקנת…', async () => {
      const next = await api.editDocument(doc, text);
      setHistory((h) => [...h, doc]);
      setDoc(next);
      setFixOpen(false);
      setInstruction('');
      setCheck(null);
      flash('תוקן');
    });

  const addImage = () =>
    run('מציירת איור לדף…', async () => {
      const prompt = doc.imagePrompt || `Header illustration for a school worksheet about: ${doc.meta?.topic || doc.title}`;
      const image = await api.image({ description: prompt, style: 'illustration', aspect: '16:9', fast: true });
      setDoc((d) => ({ ...d, image }));
    });

  const runCheck = () =>
    run('בודקת את הדף…', async () => {
      setCheck(await api.checkDocument(doc));
    });

  async function save() {
    const rec = await saveItem({ id: saved || undefined, type: 'document', title: doc.title, doc });
    setSaved(rec.id);
    flash('נשמר בתיקייה שלך');
  }

  function undo() {
    if (!history.length) return;
    setDoc(history[history.length - 1]);
    setHistory(history.slice(0, -1));
  }

  function continueWithVoice() {
    stash('live-doc', doc);
    router.push('/live');
  }

  return (
    <div className="print-block grid gap-6 lg:grid-cols-[300px_1fr]">
      {/* Actions */}
      <aside className="no-print order-1 space-y-3 lg:order-none">
        <div className="card space-y-3 p-4 lg:sticky lg:top-24">
          <div className="text-lg font-bold">מה עושים עכשיו?</div>
          <button data-tour="save" className="btn-primary w-full" onClick={save} disabled={!!busy}>
            {saved ? <><Icon name="Check" /> נשמר — לשמור שוב</> : <><Icon name="Save" /> מעולה, שמרי</>}
          </button>
          <button data-tour="fix" className="btn-soft w-full" onClick={() => setFixOpen((v) => !v)} disabled={!!busy}>
            <Icon name="Pencil" /> תקני לי…
          </button>
          <div data-tour="print" className="grid grid-cols-2 gap-2">
            <button className="btn-secondary !px-2 !text-base" onClick={printDocument} disabled={!!busy}>
              <Icon name="Printer" /> הדפסה / PDF
            </button>
            <button className="btn-secondary !px-2 !text-base" onClick={() => downloadWord(paperRef.current, doc.title)} disabled={!!busy}>
              <Icon name="FileDown" /> לוורד
            </button>
          </div>
          {hasAnswers ? (
            <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-gray-50 px-4 py-3">
              <input type="checkbox" className="h-5 w-5 accent-orange-500" checked={showAnswers} onChange={(e) => setShowAnswers(e.target.checked)} />
              <span>להראות תשובות (דף למורה)</span>
            </label>
          ) : null}
          <details className="rounded-2xl bg-gray-50 px-4 py-2">
            <summary className="cursor-pointer py-1 font-bold">עוד אפשרויות</summary>
            <div className="mt-2 grid gap-2 pb-2">
              <button className="btn-secondary !text-base" onClick={addImage} disabled={!!busy}>
                <Icon name="ImagePlus" /> {doc.image ? 'איור אחר לדף' : 'להוסיף איור לדף'}
              </button>
              {doc.image ? (
                <button className="btn-secondary !text-base" onClick={() => setDoc(({ image, ...d }) => d)} disabled={!!busy}>
                  <Icon name="ImageMinus" /> להוריד את האיור
                </button>
              ) : null}
              <button className="btn-secondary !text-base" onClick={runCheck} disabled={!!busy}>
                <Icon name="SearchCheck" /> בדיקת טעויות
              </button>
              {history.length ? (
                <button className="btn-secondary !text-base" onClick={undo} disabled={!!busy}>
                  <Icon name="Undo2" /> לבטל את התיקון האחרון
                </button>
              ) : null}
              {onRetry ? (
                <button className="btn-secondary !text-base" onClick={onRetry} disabled={!!busy}>
                  <Icon name="RotateCcw" /> להתחיל מחדש
                </button>
              ) : null}
              <button className="btn-secondary !text-base" onClick={continueWithVoice} disabled={!!busy}>
                <Icon name="Mic" /> להמשיך בשיחה קולית
              </button>
            </div>
          </details>
        </div>
      </aside>

      {/* Document */}
      <div className="space-y-4">
        {doc.note ? <div className="no-print flex items-start gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-amber-900"><Icon name="Lightbulb" /> {doc.note}</div> : null}
        {error ? <div className="no-print flex items-start gap-2 rounded-2xl bg-red-50 px-4 py-3 text-red-800"><Icon name="TriangleExclamationPoint" /> {error}</div> : null}

        {fixOpen ? (
          <div className="no-print card space-y-3 p-4">
            <div className="text-lg font-bold">מה לשנות?</div>
            <div className="flex flex-wrap gap-2">
              {QUICK_FIXES.map((q) => (
                <button key={q} className="rounded-full border-2 border-orange-200 bg-white px-4 py-1.5 hover:bg-orange-50" onClick={() => applyFix(q)} disabled={!!busy}>
                  {q}
                </button>
              ))}
            </div>
            <textarea
              className="w-full rounded-2xl border-2 border-gray-200 p-3 text-lg focus:border-brand-500 focus:outline-none"
              rows={2}
              placeholder="או כתבי במילים שלך, למשל: שאלה 3 לא ברורה, תחליפי אותה"
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
            />
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary" onClick={() => applyFix(instruction)} disabled={!instruction.trim() || !!busy}>
                <Icon name="Check" /> תקני
              </button>
              <Dictation onText={(t) => setInstruction((v) => (v ? `${v} ${t}` : t))} />
              <button className="btn-secondary" onClick={() => setFixOpen(false)}>
                ביטול
              </button>
            </div>
          </div>
        ) : null}

        {check ? (
          <div className={`no-print rounded-2xl px-4 py-3 ${check.ok ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-900'}`}>
            <div className="flex items-center gap-2 font-bold"><Icon name={check.ok ? 'CircleCheck' : 'SearchCheck'} />{check.summary}</div>
            {check.issues?.length ? (
              <ul className="mt-2 space-y-2">
                {check.issues.map((it, i) => (
                  <li key={i} className="flex flex-wrap items-center justify-between gap-2">
                    <span>• {it.problem}</span>
                    <button className="btn-soft !px-3 !py-1 !text-sm" onClick={() => applyFix(it.fix)} disabled={!!busy}>
                      תקני את זה
                    </button>
                  </li>
                ))}
                {check.issues.length > 1 ? (
                  <li>
                    <button className="btn-primary !px-4 !py-1.5 !text-base" onClick={() => applyFix(check.issues.map((x) => x.fix).join('\n'))} disabled={!!busy}>
                      תקני הכול
                    </button>
                  </li>
                ) : null}
              </ul>
            ) : null}
          </div>
        ) : null}

        {busy ? (
          <div className="no-print card">
            <Loading text={busy} />
          </div>
        ) : null}

        <div data-tour="preview" className={busy ? 'opacity-40' : ''}>
          <DocumentView ref={paperRef} doc={doc} showAnswers={showAnswers} />
        </div>
      </div>

      {toast ? (
        <div className="no-print fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-2xl bg-gray-900 px-6 py-3 text-lg text-white shadow-xl"><span className="flex items-center gap-2"><Icon name="CircleCheck" className="text-emerald-400" />{toast}</span></div>
      ) : null}
    </div>
  );
}
