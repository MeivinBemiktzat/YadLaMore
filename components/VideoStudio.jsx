'use client';
import Icon from '@/components/Icon';
import { useState } from 'react';
import { saveItem } from '@/lib/storage';

export default function VideoStudio({ initial, onRetry }) {
  const [savedId, setSavedId] = useState(initial.id || null);

  async function save() {
    const rec = await saveItem({ id: savedId || undefined, type: 'video', title: initial.description.slice(0, 50), ...initial });
    setSavedId(rec.id);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div data-tour="preview" className="card overflow-hidden p-3">
        <video src={initial.video} controls autoPlay className="w-full rounded-2xl bg-black" />
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <button data-tour="save" className="btn-primary" onClick={save}>
          {savedId ? <><Icon name="Check" /> נשמר</> : <><Icon name="Save" /> מעולה, שמרי</>}
        </button>
        <a data-tour="print" className="btn-secondary" href={initial.video} download="סרטון-יד-למורה.mp4">
          <Icon name="Download" /> הורדה
        </a>
        {onRetry ? (
          <button data-tour="fix" className="btn-secondary" onClick={onRetry}>
            <Icon name="Sparkles" /> סרטון אחר
          </button>
        ) : null}
      </div>
      <p className="text-center text-sm text-gray-500">הסרטון נשמר אצל Google ליומיים בערך. כדי לשמור אותו לתמיד — הורידי אותו למחשב.</p>
    </div>
  );
}
