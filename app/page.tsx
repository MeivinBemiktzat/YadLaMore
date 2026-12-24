import { Mic } from 'lucide-react';
import Link from 'next/link';
import { FirstVisit } from '@/components/FirstVisit';
import { ToolArt } from '@/components/ToolArt';
import { TOOLS, TOOL_ORDER } from '@/lib/tools';

export default function Home() {
  return (
    <main className="mx-auto max-w-6xl px-3 pb-10 sm:px-4">
      <FirstVisit />
      <div className="notebook py-8 pe-4 sm:pe-8">
        <h1 className="font-display text-[2.6rem] leading-[4rem] sm:text-6xl">מה נכין היום?</h1>
        <p className="max-w-xl text-lg leading-8">אתה אומר לאיזו כיתה ובאיזה נושא. הדף יוצא מוכן להדפסה.</p>

        <Link
          href="/live"
          data-tour="talk"
          className="mt-8 flex items-center gap-5 rounded-2xl border-2 border-board-deep bg-board p-5 text-white transition-colors hover:bg-board-deep sm:p-6"
        >
          <span className="grid size-16 shrink-0 place-items-center rounded-full bg-marker text-ink sm:size-20">
            <Mic size={36} aria-hidden />
          </span>
          <span>
            <span className="block font-display text-2xl leading-tight sm:text-3xl">ספר לי בקול מה אתה צריך</span>
            <span className="mt-1 block leading-snug">העוזר מקשיב, מכין ומראה לך. אפשר לעצור ולתקן באמצע.</span>
          </span>
        </Link>

        <ul data-tour="tools" className="mt-6 grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-5">
          {TOOL_ORDER.map((id) => (
            <li key={id}>
              <Link href={`/create/${id}`} className="tile">
                <ToolArt tool={id} />
                <span className="block border-t-2 border-ink px-4 py-3">
                  <span className="block font-display text-2xl leading-tight">{TOOLS[id].name}</span>
                  <span className="block leading-snug text-ink-soft">{TOOLS[id].tagline}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
