'use client';
import { useEffect, useState } from 'react';

/** Shows progress as a pupil's page filling up, line by line. */
export function Working({ steps, note }: { steps: string[]; note: string }) {
  const [done, setDone] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setDone((d) => Math.min(d + 1, steps.length - 1)), 6000);
    return () => clearInterval(timer);
  }, [steps.length]);
  return (
    <div role="status" aria-busy="true" className="notebook py-8 pe-6">
      <p className="font-display text-3xl leading-[4rem]">עובד על זה</p>
      <ul className="text-xl leading-8">
        {steps.map((s, i) => (
          <li key={s} className={i > done ? 'opacity-0' : ''}>
            <span className={i === done ? 'writing px-1' : 'px-1'}>{s}{i < done ? ' ✓' : '…'}</span>
          </li>
        ))}
      </ul>
      <p className="mt-8 leading-8 text-ink-soft">{note}</p>
    </div>
  );
}
