'use client';
import Icon from '@/components/Icon';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { startTour } from './tour';
import { tourForPath } from '@/lib/tours';

export default function HelpButton() {
  const pathname = usePathname();

  // First visit to the home page: run the welcome tour once.
  useEffect(() => {
    if (pathname !== '/') return;
    try {
      if (localStorage.getItem('toured-home')) return;
      localStorage.setItem('toured-home', '1');
    } catch {
      return;
    }
    const t = setTimeout(() => startTour('home'), 700);
    return () => clearTimeout(t);
  }, [pathname]);

  return (
    <button
      data-tour="help"
      onClick={() => startTour(tourForPath(pathname) || 'home')}
      className="no-print fixed bottom-5 left-5 z-40 flex h-16 w-16 items-center justify-center rounded-full bg-sky-600 text-3xl font-extrabold text-white shadow-xl hover:bg-sky-700"
      aria-label="עזרה — הסבר על המסך"
      title="עזרה — הסבר על המסך"
    >
      <Icon name="CircleQuestionMark" size={36} />
    </button>
  );
}
