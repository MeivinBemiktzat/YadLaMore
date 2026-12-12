import Icon from '@/components/Icon';
import Link from 'next/link';

export const metadata = { title: 'עזרה · יד למורה' };

const FAQ = [
  ['איך מתחילים?', 'בדף הבית לוחצים על מה שרוצים להכין (למשל "דף עבודה"). עונים על כמה שאלות קצרות, ולוחצים "צרי לי". אחרי חצי דקה בערך הדף מוכן.'],
  ['איך מדפיסים?', 'במסך התוצאה לוחצים "הדפסה / PDF". נפתח חלון ההדפסה של המחשב. כדי לשמור כקובץ PDF — בוחרים במדפסת "שמירה כ‑PDF".'],
  ['משהו לא מתאים בדף. מה עושים?', 'לוחצים "תקני לי…" ובוחרים תיקון מוכן (למשל "יותר קל"), או כותבים במילים פשוטות מה לשנות. אפשר גם לבטל תיקון.'],
  ['איך מקבלים דף תשובות?', 'במבחן ובדף עבודה מסמנים "להראות תשובות" ומדפיסים שוב. כך יש דף לתלמידות ודף למורה.'],
  ['איך מדברים עם העוזרת?', 'לוחצים "לדבר עם העוזרת", ואז על הכפתור הגדול. הדפדפן ישאל אם מותר להשתמש במיקרופון — לוחצים "אישור". מדברים רגיל, כמו בטלפון.'],
  ['איפה נשמרות העבודות?', 'ב"תיקייה שלי". הן נשמרות בדפדפן של המחשב הזה. אם מנקים את הדפדפן או עוברים מחשב — כדאי להוריד קודם את הקבצים.'],
  ['אפשר לערוך את הדף בוורד?', 'כן. לוחצים "לוורד", הקובץ יורד למחשב, ואפשר לפתוח ולשנות אותו בוורד כרגיל.'],
  ['כמה זה עולה?', 'כרגע האתר בחינם לכולן. יש מגבלה זמנית על כמות היצירות בשעה, כדי שיספיק לכולן.'],
  ['האתר לא נפתח / לא עובד אצלי', 'אם יש לך אינטרנט מסונן — ייתכן שצריך לבקש מחברת הסינון לפתוח את האתר. כדאי גם לנסות בדפדפן כרום.'],
];

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="flex items-center gap-3 text-3xl font-extrabold"><Icon name="CircleQuestionMark" size={34} className="text-sky-600" /> עזרה והסברים</h1>
      <div className="card flex items-start gap-3 p-5 text-lg">
        <Icon name="Lightbulb" size={26} className="text-amber-500" /> בכל מסך באתר יש כפתור כחול עם סימן שאלה בפינה. לחיצה עליו מראה הסבר עם חיצים על מה שרואים במסך.
      </div>
      <div className="space-y-3">
        {FAQ.map(([q, a]) => (
          <details key={q} className="card group p-5">
            <summary className="cursor-pointer list-none text-xl font-bold">
              <span className="ml-2 inline-block transition group-open:-rotate-90"><Icon name="ArrowLeft" size={20} className="inline" /></span>
              {q}
            </summary>
            <p className="mt-3 text-lg leading-relaxed text-gray-700">{a}</p>
          </details>
        ))}
      </div>
      <div className="text-center">
        <Link href="/" className="btn-primary">
          <Icon name="Sparkles" /> בואי נתחיל
        </Link>
      </div>
    </div>
  );
}
