import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <div className="text-6xl">🤔</div>
      <h1 className="mt-4 text-3xl font-bold">הדף הזה לא נמצא</h1>
      <Link href="/" className="btn-primary mt-6">
        לדף הבית
      </Link>
    </div>
  );
}
