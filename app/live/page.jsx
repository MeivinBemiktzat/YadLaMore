import LiveAssistant from '@/components/live/LiveAssistant';

export const metadata = { title: 'לדבר עם העוזרת · יד למורה' };

export default function LivePage() {
  return (
    <div className="space-y-4">
      <div className="no-print">
        <h1 className="text-3xl font-extrabold">🎤 לדבר עם העוזרת</h1>
        <p className="mt-1 text-lg text-gray-600">מדברים רגיל, כמו בטלפון. העוזרת מכינה, מראה לך על המסך, ושואלת אם זה מתאים.</p>
      </div>
      <LiveAssistant />
    </div>
  );
}
