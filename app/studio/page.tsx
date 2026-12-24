import type { Metadata } from 'next';
import { Suspense } from 'react';
import { StudioScreen } from '@/components/StudioScreen';

export const metadata: Metadata = { title: 'הדף שלך' };

export default function StudioPage() {
  return (
    <main className="print-path mx-auto max-w-6xl px-3 pb-10 sm:px-4">
      <Suspense>
        <StudioScreen />
      </Suspense>
    </main>
  );
}
