'use client';
import { driver } from 'driver.js';
import { TOURS } from '@/lib/tours';

const base = {
  showProgress: true,
  progressText: '{{current}} מתוך {{total}}',
  nextBtnText: 'הבא ←',
  prevBtnText: '→ הקודם',
  doneBtnText: 'הבנתי 👍',
  allowClose: true,
  overlayOpacity: 0.55,
  stagePadding: 8,
  stageRadius: 14,
};

export function startTour(name) {
  const steps = (TOURS[name] || [])
    .filter((s) => document.querySelector(s.el))
    .map((s) => ({ element: s.el, popover: { title: s.title, description: s.text, side: 'bottom', align: 'center' } }));
  if (!steps.length) return;
  driver({ ...base, steps }).drive();
}

/** Points at one element with an arrow and a short text (used by the voice assistant). */
export function highlight(selector, title, text) {
  const el = document.querySelector(selector);
  if (!el) return false;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  const d = driver({ ...base, showProgress: false, showButtons: ['close'] });
  d.highlight({ element: el, popover: { title: title || '👇 כאן', description: text || '', side: 'bottom', align: 'center' } });
  setTimeout(() => d.destroy(), 8000);
  return true;
}
