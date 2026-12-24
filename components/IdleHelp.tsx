'use client';
import { X } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { startTour } from '@/lib/client/tour';

const IDLE_MS = 30_000;

/** Offers help once per screen after half a minute without a click or a key. */
export function IdleHelp() {
  const path = usePathname();
  const [show, setShow] = useState(false);
  // While reading a finished page or talking, being "idle" is normal.
  const active = path === '/' || path.startsWith('/create');

  useEffect(() => {
    setShow(false);
    if (!active) return;
    let timer = 0;
    const arm = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        const busy = document.querySelector('.driver-active, [aria-busy="true"]');
        if (busy) return arm();
        setShow(true);
        off();
      }, IDLE_MS);
    };
    const events = ['pointerdown', 'keydown', 'scroll'] as const;
    const off = () => events.forEach((e) => window.removeEventListener(e, arm));
    events.forEach((e) => window.addEventListener(e, arm, { passive: true }));
    arm();
    return () => {
      clearTimeout(timer);
      off();
    };
  }, [path, active]);

  if (!show) return null;
  return (
    <div role="status" className="no-print fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-xl border-2 border-ink bg-marker p-2">
      <button
        type="button"
        className="btn min-h-11"
        onClick={() => {
          setShow(false);
          startTour(path);
        }}
      >
        צריך עזרה?
      </button>
      <button type="button" className="grid size-11 place-items-center" aria-label="סגור" onClick={() => setShow(false)}>
        <X size={20} aria-hidden />
      </button>
    </div>
  );
}
