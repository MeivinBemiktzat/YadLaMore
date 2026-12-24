'use client';
import { CircleHelp, FolderOpen } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { startTour } from '@/lib/client/tour';

export function Header() {
  const path = usePathname();
  return (
    <header className="no-print mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3">
      <Link href="/" className="font-display text-2xl" aria-label="יד למורה, לדף הבית">
        <span className="marker px-1">יד למורה</span>
      </Link>
      <nav className="flex items-center gap-1">
        <Link href="/folder" className="btn btn-quiet px-3" data-tour="folder" aria-current={path === '/folder' ? 'page' : undefined}>
          <FolderOpen size={22} aria-hidden />
          <span className="max-sm:sr-only">התיקייה שלי</span>
        </Link>
        <button type="button" className="btn btn-quiet px-3" data-tour="help" onClick={() => startTour(path)}>
          <CircleHelp size={22} aria-hidden />
          עזרה
        </button>
      </nav>
    </header>
  );
}
