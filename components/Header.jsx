import Link from 'next/link';

export default function Header() {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-orange-100 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 text-2xl font-extrabold text-brand-700">
          <span className="text-3xl">🤲</span> יד למורה
        </Link>
        <nav className="flex items-center gap-2">
          <Link href="/my" data-tour="folder" className="btn-secondary !px-4 !py-2 !text-base">
            📁 <span className="hidden sm:inline">התיקייה שלי</span>
          </Link>
          <Link href="/live" className="btn-primary !px-4 !py-2 !text-base">
            🎤 <span className="hidden sm:inline">לדבר עם העוזרת</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
