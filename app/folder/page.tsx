import type { Metadata } from 'next';
import { Folder } from '@/components/Folder';

export const metadata: Metadata = { title: 'התיקייה שלי' };

export default function FolderPage() {
  return (
    <main className="mx-auto max-w-5xl px-3 pb-10 sm:px-4">
      <Folder />
    </main>
  );
}
