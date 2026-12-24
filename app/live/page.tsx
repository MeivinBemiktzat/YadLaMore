import type { Metadata } from 'next';
import { LiveRoom } from '@/components/LiveRoom';

export const metadata: Metadata = { title: 'שיחה עם העוזר' };

export default function LivePage() {
  return (
    <main className="print-path mx-auto max-w-6xl px-3 pb-10 sm:px-4">
      <LiveRoom />
    </main>
  );
}
