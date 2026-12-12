// Guided tours (arrows + explanations). Each element marked with data-tour="…".

export const TOURS = {
  home: [
    { el: '[data-tour="welcome"]', title: 'ברוכה הבאה! 👋', text: 'כאן מכינים דפי עבודה, מבחנים, תמונות וסרטונים — ה‑AI עושה את העבודה בשבילך.' },
    { el: '[data-tour="tiles"]', title: 'בוחרים מה להכין', text: 'לוחצים על אחד הריבועים. אחר כך יופיעו כמה שאלות פשוטות, אחת בכל פעם.' },
    { el: '[data-tour="live"]', title: 'או פשוט מדברים 🎤', text: 'אפשר לדבר עם העוזרת בקול: אומרים מה צריך, והיא מכינה, מראה ומתקנת.' },
    { el: '[data-tour="folder"]', title: 'התיקייה שלי', text: 'כל מה ששמרת נמצא כאן, ואפשר להדפיס אותו שוב מתי שרוצים.' },
    { el: '[data-tour="help"]', title: 'תמיד יש עזרה', text: 'בכל מסך אפשר ללחוץ על סימן השאלה, ויופיע הסבר עם חיצים.' },
  ],
  wizard: [
    { el: '[data-tour="progress"]', title: 'איפה אני?', text: 'הפס מראה כמה שאלות נשארו. בדרך כלל 3–5 שאלות קצרות.' },
    { el: '[data-tour="question"]', title: 'עונים על השאלה', text: 'לוחצים על התשובה המתאימה או כותבים במילים פשוטות.' },
    { el: '[data-tour="next"]', title: 'ממשיכים', text: 'כשמסיימים — לוחצים כאן. אפשר תמיד לחזור אחורה.' },
  ],
  result: [
    { el: '[data-tour="preview"]', title: 'הנה התוצאה', text: 'כך זה ייראה בהדפסה. קראי ובדקי שהכול מתאים.' },
    { el: '[data-tour="fix"]', title: 'רוצה לשנות?', text: 'לוחצים "תקני לי" וכותבים מה לשנות, למשל "יותר קל" או "עוד 3 שאלות".' },
    { el: '[data-tour="print"]', title: 'הדפסה ושמירה', text: 'מדפיסים, שומרים כ‑PDF, או מורידים לוורד כדי לערוך במחשב.' },
    { el: '[data-tour="save"]', title: 'שמירה בתיקייה', text: 'שומרים כדי למצוא את זה אחר כך ב"תיקייה שלי".' },
  ],
  live: [
    { el: '[data-tour="mic"]', title: 'מתחילים לדבר', text: 'לוחצים על הכפתור הגדול ומאשרים שימוש במיקרופון. אחר כך פשוט מדברים.' },
    { el: '[data-tour="workspace"]', title: 'כאן מופיעה העבודה', text: 'כל מה שהעוזרת מכינה מופיע כאן מיד, ואפשר לבקש ממנה לתקן.' },
    { el: '[data-tour="chat"]', title: 'מה נאמר בשיחה', text: 'כאן רואים את השיחה בכתב. אפשר גם להקליד במקום לדבר.' },
  ],
  folder: [
    { el: '[data-tour="items"]', title: 'העבודות שלך', text: 'לוחצים על עבודה כדי לפתוח, להדפיס או להמשיך לתקן אותה.' },
  ],
};

export function tourForPath(pathname) {
  if (pathname === '/') return 'home';
  if (pathname.startsWith('/create')) return document.querySelector('[data-tour="preview"]') ? 'result' : 'wizard';
  if (pathname.startsWith('/live')) return 'live';
  if (pathname.startsWith('/my')) return 'folder';
  return null;
}
