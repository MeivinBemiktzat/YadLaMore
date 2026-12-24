'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { illustrate, messageOf } from '@/lib/client/api';
import { getDoc } from '@/lib/client/store';
import { useWorkspace } from '@/lib/client/workspace';
import { Studio } from './Studio';

export function StudioScreen() {
  const params = useSearchParams();
  const id = params.get('id');
  const picture = params.get('picture') === '1';
  const ws = useWorkspace();
  const { open, change, current } = ws;
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [pictureError, setPictureError] = useState('');
  const started = useRef<string | null>(null);

  useEffect(() => {
    if (started.current === id) return;
    started.current = id;
    void (async () => {
      const record = id ? await getDoc(id) : null;
      if (started.current !== id) return;
      if (!record) return setMissing(true);
      setMissing(false);
      open(record);
      if (!picture || record.doc.type === 'image' || record.doc.image) return;
      // Reloading the page must not draw (and pay for) the picture again.
      window.history.replaceState(null, '', `/studio?id=${id}`);
      setBusy('מצייר איור לדף');
      setPictureError('');
      try {
        const image = await illustrate(record.doc);
        if (current()?.id === id) change((d) => (d.type === 'image' ? d : { ...d, image }));
      } catch (e) {
        setPictureError(messageOf(e));
      } finally {
        setBusy(null);
      }
    })();
  }, [id, picture, open, change, current]);

  if (missing) {
    return (
      <div className="notebook py-10 pe-6">
        <h1 className="font-display text-4xl leading-[4rem]">לא מצאתי את הדף הזה</h1>
        <p className="leading-8">הדפים נשמרים במכשיר שבו הוכנו. אולי הכנת אותו במכשיר אחר, או שהוא נמחק.</p>
        <Link href="/" className="btn btn-main mt-4">הכן דף חדש</Link>
      </div>
    );
  }
  return (
    <>
      {pictureError && (
        <p role="alert" className="no-print mb-3 rounded-xl border-2 border-margin bg-paper px-4 py-3">הדף מוכן, אבל האיור לא: {pictureError}</p>
      )}
      <Studio ws={ws} busy={busy} />
    </>
  );
}
