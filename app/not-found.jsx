import Icon from '@/components/Icon';
import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <Icon name="CircleQuestionMark" size={72} strokeWidth={1.5} className="mx-auto text-gray-400" />
      <h1 className="mt-4 text-3xl font-bold">הדף הזה לא נמצא</h1>
      <Link href="/" className="btn-primary mt-6">
        לדף הבית
      </Link>
    </div>
  );
}
