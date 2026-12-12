'use client';
import Icon from '@/components/Icon';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { listItems, deleteItem } from '@/lib/storage';
import DocumentStudio from './DocumentStudio';
import ImageStudio from './ImageStudio';
import VideoStudio from './VideoStudio';

const ICONS = { worksheet: 'FileText', test: 'ClipboardCheck', cards: 'Layers', story: 'BookOpen', lesson: 'ClipboardList', image: 'Palette', video: 'Clapperboard' };

export default function MyFolder() {
  const [items, setItems] = useState(null);
  const [open, setOpen] = useState(null);

  async function load() {
    setItems(await listItems());
  }
  useEffect(() => {
    load();
  }, []);

  async function remove(item) {
    if (!confirm(`למחוק את "${item.title}"?`)) return;
    await deleteItem(item.id);
    load();
  }

  if (open) {
    return (
      <div>
        <button className="no-print btn-secondary mb-4" onClick={() => { setOpen(null); load(); }}>
          <Icon name="ArrowRight" /> חזרה לתיקייה
        </button>
        {open.type === 'document' ? <DocumentStudio initialDoc={open.doc} savedId={open.id} /> : null}
        {open.type === 'image' ? <ImageStudio initial={open} /> : null}
        {open.type === 'video' ? <VideoStudio initial={open} /> : null}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="flex items-center gap-3 text-3xl font-extrabold"><Icon name="FolderOpen" size={34} className="text-brand-500" /> התיקייה שלי</h1>
      <p className="text-gray-600">העבודות נשמרות במחשב הזה, בדפדפן הזה. במחשב אחר התיקייה תהיה ריקה.</p>
      {items === null ? <div className="text-gray-500">טוענת…</div> : null}
      {items && !items.length ? (
        <div className="card p-10 text-center">
          <Icon name="Inbox" size={72} strokeWidth={1.5} className="mx-auto text-gray-400" />
          <div className="mt-3 text-xl">עדיין אין כאן כלום.</div>
          <Link href="/" className="btn-primary mt-5">
            <Icon name="Sparkles" /> להכין משהו ראשון
          </Link>
        </div>
      ) : null}
      <div data-tour="items" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(items || []).map((it) => {
          const kind = it.type === 'document' ? it.doc?.kind : it.type;
          return (
            <div key={it.id} className="card flex flex-col overflow-hidden">
              <button onClick={() => setOpen(it)} className="flex flex-1 flex-col items-start gap-2 p-5 text-right hover:bg-orange-50">
                {it.type === 'image' ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={it.image} alt="" className="h-36 w-full rounded-xl object-cover" />
                ) : (
                  <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-50 text-brand-600"><Icon name={ICONS[kind] || 'FileText'} size={36} /></span>
                )}
                <span className="text-lg font-bold">{it.title}</span>
                <span className="text-sm text-gray-500">{new Date(it.savedAt).toLocaleDateString('he-IL')}</span>
              </button>
              <div className="flex border-t border-gray-100">
                <button onClick={() => setOpen(it)} className="flex-1 py-2 font-bold text-brand-700 hover:bg-orange-50">
                  פתיחה
                </button>
                <button onClick={() => remove(it)} className="flex-1 py-2 text-gray-500 hover:bg-red-50 hover:text-red-700">
                  <span className="inline-flex items-center gap-1"><Icon name="Trash" size={18} /> מחיקה</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
