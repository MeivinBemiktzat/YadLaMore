import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <div className="notebook py-10 pe-6">
        <h1 className="font-display text-4xl leading-[4rem]">הדף הזה לא קיים</h1>
        <Link href="/" className="btn btn-main mt-4">חזור לדף הבית</Link>
      </div>
    </main>
  );
}
