'use client';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type Ref } from 'react';
import type { View } from '@/lib/client/export';
import { paginate } from '@/lib/paginate';
import type { TextDoc } from '@/lib/types';
import { buildBlocks } from './blocks';

const PAGE_W = 794; // A4 at 96dpi
const PAGE_H = 1123;
const PAD_X = 56;
const PAD_TOP = 48;
const BODY_H = 1012;
const GAP = 24;

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** Renders a document as real A4 pages: what is shown is what prints. */
export function Sheet({
  doc,
  view,
  onChange,
  pagesRef,
}: {
  doc: TextDoc;
  view: View;
  onChange?: (update: (doc: TextDoc) => TextDoc) => void;
  pagesRef?: Ref<HTMLDivElement>;
}) {
  const plain = useMemo(() => buildBlocks(doc, view), [doc, view]);
  const blocks = useMemo(() => buildBlocks(doc, view, onChange), [doc, view, onChange]);
  const measureRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<number[][]>([]);
  const [scale, setScale] = useState(1);

  useIsoLayoutEffect(() => {
    let live = true;
    const measure = () => {
      const root = measureRef.current;
      if (!root || !live) return;
      const heights = [...root.children].map((c) => (c as HTMLElement).offsetHeight);
      setPages(paginate(heights, plain.map((b) => Boolean(b.keepWithNext)), BODY_H));
    };
    measure();
    document.fonts?.ready.then(measure);
    return () => {
      live = false;
    };
  }, [plain]);

  useIsoLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const fit = () => setScale(Math.min(1, frame.clientWidth / PAGE_W));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  // While a new version is being measured the old page list may not fit it.
  const current = pages.map((page) => page.filter((i) => i < blocks.length)).filter((page) => page.length);
  const height = current.length * PAGE_H + Math.max(0, current.length - 1) * GAP;

  return (
    <div ref={frameRef} className="sheet-frame w-full">
      <div className="measure" aria-hidden>
        <div ref={measureRef} style={{ width: PAGE_W - PAD_X * 2 }} className="sheet-ink">
          {plain.map((b) => (
            <div key={b.key} className="flow-root">{b.node}</div>
          ))}
        </div>
      </div>
      <div className="sheet-fit" style={{ height: height * scale }}>
        <div ref={pagesRef} className="sheet-pages" style={{ width: PAGE_W, transform: `scale(${scale})`, gap: GAP }}>
          {current.map((page, i) => (
            <article
              key={i}
              className="sheet-page sheet-ink"
              style={{ width: PAGE_W, height: PAGE_H, padding: `${PAD_TOP}px ${PAD_X}px 0` }}
              aria-label={`עמוד ${i + 1} מתוך ${current.length}`}
            >
              {page.map((index) => (
                <div key={blocks[index].key} className="flow-root">{blocks[index].node}</div>
              ))}
              {current.length > 1 && <footer className="sheet-number">עמוד {i + 1} מתוך {current.length}</footer>}
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
