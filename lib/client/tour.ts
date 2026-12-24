import { driver, type DriveStep } from 'driver.js';

const step = (id: string, title: string, description: string): DriveStep => ({
  element: `[data-tour="${id}"]`,
  popover: { title, description },
});

const HELP = step('help', 'נתקעת?', 'הכפתור הזה מסביר כל מסך מחדש, מתי שתרצה.');

const TOURS: [test: (path: string) => boolean, steps: DriveStep[]][] = [
  [
    (p) => p === '/',
    [
      { popover: { title: 'ברוך הבא!', description: 'כאן מכינים חומר לכיתה בלי להסתבך. ארבע תחנות קצרות ומתחילים.' } },
      step('tools', 'בוחרים מה להכין', 'לחץ על מה שאתה צריך. נשאל אותך שאלה אחת בכל פעם.'),
      step('talk', 'אפשר גם פשוט לדבר', 'ספר לעוזר הקולי מה אתה צריך, והוא יכין הכול בזמן שאתם מדברים.'),
      step('folder', 'הכול נשמר', 'כל מה שהכנת מחכה לך כאן, במכשיר הזה.'),
      HELP,
    ],
  ],
  [
    (p) => p.startsWith('/create'),
    [
      step('question', 'שאלה אחת בכל מסך', 'ענה עליה, ונעבור לבאה.'),
      step('answer', 'כאן עונים', 'לחץ על אחת האפשרויות, או כתוב במילים שלך.'),
      step('back', 'טעית?', 'תמיד אפשר לחזור אחורה ולשנות.'),
    ],
  ],
  [
    (p) => p.startsWith('/studio'),
    [
      step('page', 'זה הדף שלך', 'ככה בדיוק הוא יודפס. אפשר ללחוץ על כל משפט ולתקן אותו ביד.'),
      step('answers', 'תשובות', 'כאן עוברים לדף התשובות, שמיועד רק לך.'),
      step('fix', 'משהו לא מתאים?', 'כתוב מה לשנות, למשל "תוסיף עוד 3 שאלות", והדף יתעדכן.'),
      step('save', 'מרוצה?', 'שמור בתיקייה שלך.'),
      step('pdf', 'מוכן לכיתה', 'הורד קובץ, או הדפס מיד.'),
    ],
  ],
  [
    (p) => p.startsWith('/live'),
    [
      step('talk-start', 'מתחילים לדבר', 'לחץ, ואשר לדפדפן להשתמש במיקרופון. אחר כך פשוט ספר מה אתה צריך.'),
      step('pause', 'צריך רגע?', 'השהה את השיחה וחזור אליה מתי שנוח.'),
      step('page', 'כאן יופיע הדף', 'העוזר מראה כל מה שהוא מכין, ואפשר לשנות גם ביד.'),
    ],
  ],
  [(p) => p.startsWith('/folder'), [step('files', 'התיקייה שלך', 'לחץ על דף כדי לפתוח אותו שוב, לשנות או להדפיס.')]],
];

const visible = (s: DriveStep) => {
  if (!s.element) return true;
  const el = document.querySelector<HTMLElement>(s.element as string);
  return Boolean(el && el.offsetParent !== null);
};

const smooth = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;

export function startTour(path: string) {
  const steps = (TOURS.find(([test]) => test(path))?.[1] ?? [HELP]).filter(visible);
  driver({
    steps: steps.length ? steps : [HELP],
    animate: smooth(),
    showProgress: steps.length > 1,
    progressText: '{{current}} מתוך {{total}}',
    nextBtnText: 'הבא',
    prevBtnText: 'הקודם',
    doneBtnText: 'הבנתי',
    overlayColor: '#1c2a4a',
    overlayOpacity: 0.55,
    stagePadding: 8,
    stageRadius: 12,
  }).drive();
}

/** The voice assistant pointing at a button. False when it is not on screen. */
export function pointAt(id: string, text: string): boolean {
  const target = step(id, 'לחץ כאן', text);
  if (!visible(target)) return false;
  driver({
    animate: smooth(),
    overlayColor: '#1c2a4a',
    overlayOpacity: 0.45,
    stagePadding: 8,
    stageRadius: 12,
    showButtons: ['close'],
  }).highlight(target);
  return true;
}
