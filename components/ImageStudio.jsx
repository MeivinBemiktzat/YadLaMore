'use client';
import Icon from '@/components/Icon';
import { useState } from 'react';
import Loading from './Loading';
import Dictation from './Dictation';
import { api } from '@/lib/api';
import { saveItem } from '@/lib/storage';
import { downloadDataUrl, safeName } from '@/lib/exportDoc';

const QUICK = ['יותר פשוט', 'יותר צבעוני', 'בלי רקע', 'קווים עבים יותר', 'מצחיק וחמוד יותר'];

export default function ImageStudio({ initial, onRetry }) {
  const [item, setItem] = useState(initial); // { image, description, style, aspect }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [change, setChange] = useState('');
  const [savedId, setSavedId] = useState(initial.id || null);
  const [toast, setToast] = useState('');

  async function regenerate(extra) {
    setBusy(true);
    setError('');
    try {
      const description = extra ? `${item.description}. ${extra}` : item.description;
      const image = await api.image({ description, style: item.style, aspect: item.aspect });
      setItem({ ...item, image, description });
      setChange('');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    const rec = await saveItem({ id: savedId || undefined, type: 'image', title: item.description.slice(0, 50), ...item });
    setSavedId(rec.id);
    setToast('נשמר בתיקייה שלך');
    setTimeout(() => setToast(''), 2500);
  }

  function printImage() {
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(`<html dir="rtl"><body style="margin:0;display:flex;align-items:center;justify-content:center;height:100vh"><img src="${item.image}" style="max-width:100%;max-height:100%" onload="setTimeout(()=>print(),200)"></body></html>`);
    w.document.close();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
      <aside className="no-print space-y-3">
        <div className="card space-y-3 p-4 lg:sticky lg:top-24">
          <div className="text-lg font-bold">מה עושים עכשיו?</div>
          <button data-tour="save" className="btn-primary w-full" onClick={save} disabled={busy}>
            {savedId ? <><Icon name="Check" /> נשמר</> : <><Icon name="Save" /> מעולה, שמרי</>}
          </button>
          <div data-tour="print" className="grid grid-cols-2 gap-2">
            <button className="btn-secondary !px-2 !text-base" onClick={() => downloadDataUrl(item.image, `${safeName(item.description)}.png`)} disabled={busy}>
              <Icon name="Download" /> הורדה
            </button>
            <button className="btn-secondary !px-2 !text-base" onClick={printImage} disabled={busy}>
              <Icon name="Printer" /> הדפסה
            </button>
          </div>
          <button className="btn-secondary w-full" onClick={() => regenerate()} disabled={busy}>
            <Icon name="RefreshCw" /> עוד גרסה
          </button>
          {onRetry ? (
            <button className="btn-secondary w-full" onClick={onRetry} disabled={busy}>
              <Icon name="Sparkles" /> תמונה חדשה
            </button>
          ) : null}
        </div>
      </aside>
      <div className="space-y-4">
        {error ? <div className="flex items-start gap-2 rounded-2xl bg-red-50 px-4 py-3 text-red-800"><Icon name="TriangleExclamationPoint" /> {error}</div> : null}
        <div data-tour="fix" className="no-print card space-y-3 p-4">
          <div className="flex items-center gap-2 text-lg font-bold"><Icon name="Pencil" /> רוצה לשנות משהו?</div>
          <div className="flex flex-wrap gap-2">
            {QUICK.map((q) => (
              <button key={q} className="rounded-full border-2 border-orange-200 bg-white px-4 py-1.5 hover:bg-orange-50" onClick={() => regenerate(q)} disabled={busy}>
                {q}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              className="min-w-0 flex-1 rounded-2xl border-2 border-gray-200 px-4 py-2 text-lg focus:border-brand-500 focus:outline-none"
              placeholder="למשל: להוסיף עוד פרחים"
              value={change}
              onChange={(e) => setChange(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && change.trim() && regenerate(change)}
            />
            <button className="btn-primary" onClick={() => regenerate(change)} disabled={busy || !change.trim()}>
              תקני
            </button>
            <Dictation onText={(t) => setChange(t)} />
          </div>
        </div>
        <div data-tour="preview" className="card flex min-h-[300px] items-center justify-center p-4">
          {busy ? (
            <Loading messages={['מציירת…', 'מוסיפה צבעים…', 'עוד רגע…']} />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.image} alt={item.description} className="max-h-[70vh] rounded-2xl object-contain" />
          )}
        </div>
      </div>
      {toast ? <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-2xl bg-gray-900 px-6 py-3 text-lg text-white shadow-xl"><span className="flex items-center gap-2"><Icon name="CircleCheck" className="text-emerald-400" />{toast}</span></div> : null}
    </div>
  );
}
