'use client';
import { Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { listDocs, removeDoc } from '@/lib/client/store';
import { TOOLS } from '@/lib/tools';
import type { SavedDoc } from '@/lib/types';
import { ToolArt } from './ToolArt';

const date = new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'long' });

export function Folder() {
  const [docs, setDocs] = useState<SavedDoc[] | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  useEffect(() => void listDocs().then(setDocs), []);

  return (
    <div className="notebook min-h-[24rem] py-8 pe-4 sm:pe-8">
      <h1 className="font-display text-4xl leading-[4rem]">התיקייה שלי</h1>
      {docs?.length === 0 && (
        <div className="leading-8">
          <p className="text-lg">עוד אין כאן דפים. כל מה שתכין יופיע כאן.</p>
          <Link href="/" className="btn btn-main mt-4">הכן את הדף הראשון</Link>
        </div>
      )}
      {docs && docs.length > 0 && (
        <>
          <p className="leading-8">הדפים שמורים במכשיר הזה בלבד. טיוטה היא דף שעוד לא לחצת עליו &quot;שמור&quot;.</p>
          <ul data-tour="files" className="mt-4 grid gap-4 min-[420px]:grid-cols-2 lg:grid-cols-3">
            {docs.map((r) => (
              <li key={r.id} className="relative">
                <Link href={`/studio?id=${r.id}`} className="tile">
                  <span className="block h-32 overflow-hidden">
                    {r.doc.type === 'image' ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={r.doc.image} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <ToolArt tool={r.doc.type} />
                    )}
                  </span>
                  <span className="block flex-1 border-t-2 border-ink bg-paper py-3 pe-14 ps-4">
                    <span className="line-clamp-2 text-xl font-bold leading-tight">{r.doc.title}</span>
                    <span className="block text-ink-soft">
                      {TOOLS[r.doc.type].name}{r.doc.type !== 'image' && `, ${r.doc.grade}`}, {date.format(r.updatedAt)}{!r.saved && ' (טיוטה)'}
                    </span>
                  </span>
                </Link>
                <button
                  type="button"
                  className="absolute bottom-3 left-2 grid size-11 place-items-center rounded-lg hover:bg-desk"
                  aria-label={`מחק את ${r.doc.title}`}
                  onClick={() => setAsking(r.id)}
                >
                  <Trash2 size={20} aria-hidden />
                </button>
                {asking === r.id && (
                  <div role="alertdialog" aria-label="אישור מחיקה" className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-[14px] border-2 border-margin bg-paper p-4 text-center">
                    <p className="font-bold leading-tight">למחוק את הדף? אי אפשר לשחזר אותו.</p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        className="btn btn-main"
                        onClick={async () => {
                          await removeDoc(r.id);
                          setAsking(null);
                          setDocs(await listDocs());
                        }}
                      >
                        מחק
                      </button>
                      <button type="button" className="btn" autoFocus onClick={() => setAsking(null)}>השאר</button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
