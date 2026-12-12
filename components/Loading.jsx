'use client';
import Icon from '@/components/Icon';
import { useEffect, useState } from 'react';

const MESSAGES = ['חושבת על רעיונות…', 'כותבת את השאלות…', 'בודקת שהכול מתאים לגיל…', 'מסדרת יפה לדף…', 'עוד רגע וזה מוכן…'];

export default function Loading({ text, messages = MESSAGES, seconds }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % messages.length), 3500);
    return () => clearInterval(t);
  }, [messages.length]);
  return (
    <div className="flex flex-col items-center justify-center gap-5 py-16 text-center" role="status" aria-live="polite">
      <div className="relative h-24 w-24">
        <div className="absolute inset-0 animate-spin rounded-full border-8 border-orange-100 border-t-brand-500" />
        <div className="absolute inset-0 flex items-center justify-center text-brand-500"><Icon name="Sparkles" size={36} /></div>
      </div>
      <div className="text-2xl font-bold">{text || messages[i]}</div>
      {seconds != null ? <div className="text-gray-500">עברו {seconds} שניות</div> : null}
      <div className="text-gray-500">אפשר להמתין כאן, זה לוקח בדרך כלל פחות מדקה.</div>
    </div>
  );
}
