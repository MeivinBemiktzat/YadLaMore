import Icon from '@/components/Icon';
import Link from 'next/link';
import { TOOLS } from '@/lib/tools';

export default function Home() {
  return (
    <div className="space-y-10">
      <section data-tour="welcome" className="rounded-[2rem] bg-gradient-to-l from-orange-100 via-amber-50 to-sky-50 px-6 py-10 text-center sm:px-10">
        <h1 className="flex items-center justify-center gap-3 text-4xl font-extrabold leading-tight sm:text-5xl">מה נכין היום? <Icon name="Sparkles" size={40} className="text-brand-500" /></h1>
        <p className="mx-auto mt-4 max-w-2xl text-xl text-gray-700">
          בוחרים מה צריך, עונים על כמה שאלות קצרות — וה‑AI מכין בשבילך דף מוכן להדפסה. בלי ידע במחשבים.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/live" data-tour="live" className="btn-primary !px-8 !py-4 !text-xl">
            <Icon name="Mic" size={26} /> לדבר עם העוזרת בקול
          </Link>
          <a href="#tiles" className="btn-secondary !px-8 !py-4 !text-xl">
            <Icon name="MousePointerClick" size={26} /> לבחור בלחיצות
          </a>
        </div>
      </section>

      <section id="tiles" data-tour="tiles">
        <h2 className="mb-4 text-2xl font-bold">לחצי על מה שתרצי להכין:</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {TOOLS.map((t) => (
            <Link
              key={t.id}
              href={`/create/${t.id}`}
              className={`group flex flex-col items-center gap-2 rounded-3xl border-2 p-6 text-center shadow-sm transition hover:-translate-y-1 hover:shadow-lg ${t.color}`}
            >
              <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-white/70 transition group-hover:scale-110"><Icon name={t.icon} size={44} strokeWidth={1.75} /></span>
              <span className="text-2xl font-extrabold">{t.title}</span>
              <span className="text-base opacity-80">{t.blurb}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {[
          ['MousePointerClick', 'בוחרים', 'מה להכין — דף עבודה, מבחן, תמונה…'],
          ['PenLine', 'עונים', 'על 3–5 שאלות פשוטות: גיל, נושא, כמה שאלות'],
          ['Printer', 'מדפיסים', 'בודקים, מבקשים תיקון אם צריך, ומדפיסים'],
        ].map(([n, t, d]) => (
          <div key={t} className="card flex items-start gap-4 p-5">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-100 text-brand-600"><Icon name={n} size={28} /></span>
            <div>
              <div className="text-xl font-bold">{t}</div>
              <div className="text-gray-600">{d}</div>
            </div>
          </div>
        ))}
      </section>

      <p className="text-center text-gray-600">
        צריכה עזרה? לחצי על <span className="rounded-full bg-sky-600 px-2 font-bold text-white">?</span> בפינה, או קראי את{' '}
        <Link href="/help" className="font-bold text-sky-700 underline">
          דף ההסברים
        </Link>
        .
      </p>
    </div>
  );
}
