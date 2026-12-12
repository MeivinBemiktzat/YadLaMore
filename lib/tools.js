// Catalog of everything a teacher can make, and the wizard questions for each.

export const GRADES = ['גן', 'כיתה א׳', 'כיתה ב׳', 'כיתה ג׳', 'כיתה ד׳', 'כיתה ה׳', 'כיתה ו׳', 'כיתה ז׳', 'כיתה ח׳'];

const gradeStep = { id: 'grade', type: 'choice', question: 'לאיזה גיל?', options: GRADES.map((g) => ({ value: g, label: g })) };

const QUESTION_TYPES = [
  { value: 'multiple', label: 'שאלות אמריקאיות', icon: '🔘' },
  { value: 'truefalse', label: 'נכון / לא נכון', icon: '✔️' },
  { value: 'fill', label: 'השלמת משפטים', icon: '✏️' },
  { value: 'match', label: 'התאמה', icon: '🔗' },
  { value: 'open', label: 'שאלות פתוחות', icon: '💬' },
  { value: 'draw', label: 'משימת ציור', icon: '🖍️' },
];

const notesStep = {
  id: 'notes',
  type: 'text',
  optional: true,
  question: 'משהו נוסף שחשוב לך? (לא חובה)',
  placeholder: 'למשל: עם ניקוד, אותיות גדולות, להזכיר את פרשת השבוע…',
  examples: ['עם ניקוד', 'אותיות גדולות', 'שאלות קצרות', 'לתלמידות מתקשות'],
};

export const TOOLS = [
  {
    id: 'worksheet',
    kind: 'document',
    title: 'דף עבודה',
    icon: '📝',
    color: 'bg-sky-100 text-sky-900 border-sky-300',
    blurb: 'דף תרגול מוכן להדפסה',
    steps: [
      gradeStep,
      {
        id: 'topic',
        type: 'text',
        question: 'על מה יהיה הדף?',
        placeholder: 'למשל: ברכות הנהנין, חיבור עד 20, פרשת לך לך…',
        examples: ['ברכות הנהנין', 'חיבור וחיסור עד 20', 'אותיות א׳–ה׳', 'פרשת השבוע', 'חנוכה'],
      },
      { id: 'types', type: 'multi', question: 'אילו תרגילים להכניס?', options: QUESTION_TYPES, default: ['multiple', 'fill', 'open'] },
      { id: 'count', type: 'choice', question: 'כמה שאלות בערך?', options: [5, 8, 10, 15].map((n) => ({ value: n, label: String(n) })), default: 8 },
      notesStep,
    ],
  },
  {
    id: 'test',
    kind: 'document',
    title: 'מבחן / בוחן',
    icon: '✅',
    color: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    blurb: 'עם ניקוד ודף תשובות',
    steps: [
      gradeStep,
      {
        id: 'topic',
        type: 'text',
        question: 'על איזה חומר המבחן?',
        placeholder: 'למשל: לוח הכפל, ספר שמות פרקים א–ה…',
        examples: ['לוח הכפל', 'הלכות שבת לילדים', 'חלקי הצמח', 'מפת ארץ ישראל'],
      },
      { id: 'types', type: 'multi', question: 'אילו סוגי שאלות?', options: QUESTION_TYPES.filter((t) => t.value !== 'draw'), default: ['multiple', 'truefalse', 'open'] },
      { id: 'count', type: 'choice', question: 'כמה שאלות?', options: [5, 10, 15, 20].map((n) => ({ value: n, label: String(n) })), default: 10 },
      {
        id: 'difficulty',
        type: 'choice',
        question: 'באיזו רמה?',
        options: [
          { value: 'קל', label: 'קל 🙂' },
          { value: 'בינוני', label: 'בינוני 😊' },
          { value: 'מאתגר', label: 'מאתגר 💪' },
        ],
        default: 'בינוני',
      },
      notesStep,
    ],
  },
  {
    id: 'image',
    kind: 'image',
    title: 'תמונה / איור',
    icon: '🎨',
    color: 'bg-amber-100 text-amber-900 border-amber-300',
    blurb: 'איור לדף, ללוח או לכרטיס',
    steps: [
      {
        id: 'description',
        type: 'text',
        question: 'מה לצייר?',
        placeholder: 'למשל: סוכה מקושטת עם פירות, גן ירוק עם פרפרים…',
        examples: ['סוכה מקושטת', 'תפוח בדבש', 'פרפר צבעוני', 'בית כנסת עם ספרי קודש', 'שבעת המינים'],
      },
      {
        id: 'style',
        type: 'choice',
        question: 'באיזה סגנון?',
        options: [
          { value: 'illustration', label: '🖌️ איור צבעוני' },
          { value: 'coloring', label: '🖍️ דף צביעה' },
          { value: 'sticker', label: '⭐ מדבקה / אייקון' },
          { value: 'watercolor', label: '💧 צבעי מים' },
          { value: 'realistic', label: '📷 כמו תמונה אמיתית' },
        ],
        default: 'illustration',
      },
      {
        id: 'aspect',
        type: 'choice',
        question: 'באיזו צורה?',
        options: [
          { value: '1:1', label: '⬛ ריבוע' },
          { value: '3:4', label: '▯ לאורך (דף)' },
          { value: '16:9', label: '▭ לרוחב (לוח/מצגת)' },
        ],
        default: '1:1',
      },
    ],
  },
  {
    id: 'coloring',
    kind: 'image',
    title: 'דף צביעה',
    icon: '🖍️',
    color: 'bg-rose-100 text-rose-900 border-rose-300',
    blurb: 'קווים שחורים, מוכן להדפסה',
    fixed: { style: 'coloring', aspect: '3:4' },
    steps: [
      {
        id: 'description',
        type: 'text',
        question: 'מה יהיה בדף הצביעה?',
        placeholder: 'למשל: חנוכייה עם שמונה נרות…',
        examples: ['חנוכייה', 'כלי המשכן', 'תיבת נח עם חיות', 'שופר ותפוח', 'ענני כבוד במדבר'],
      },
    ],
  },
  {
    id: 'cards',
    kind: 'document',
    title: 'כרטיסיות',
    icon: '🃏',
    color: 'bg-violet-100 text-violet-900 border-violet-300',
    blurb: 'משחק זיכרון וכרטיסי לימוד',
    steps: [
      gradeStep,
      {
        id: 'topic',
        type: 'text',
        question: 'על מה הכרטיסיות?',
        placeholder: 'למשל: מילים באנגלית, שמות הפרשיות, צבעים…',
        examples: ['פרשיות ספר בראשית', 'בעלי חיים', 'צבעים וצורות', 'ברכות'],
      },
      {
        id: 'cardType',
        type: 'choice',
        question: 'איזה סוג כרטיסיות?',
        options: [
          { value: 'מילה ואימוג׳י', label: '🖼️ מילה ותמונה' },
          { value: 'שאלה ותשובה', label: '❓ שאלה ותשובה' },
          { value: 'זוגות למשחק זיכרון', label: '🧠 זוגות לזיכרון' },
        ],
        default: 'שאלה ותשובה',
      },
      { id: 'count', type: 'choice', question: 'כמה כרטיסיות?', options: [8, 12, 16, 20].map((n) => ({ value: n, label: String(n) })), default: 12 },
    ],
  },
  {
    id: 'story',
    kind: 'document',
    title: 'סיפור',
    icon: '📖',
    color: 'bg-orange-100 text-orange-900 border-orange-300',
    blurb: 'סיפור עם מסר, לגן ולכיתה',
    steps: [
      gradeStep,
      {
        id: 'topic',
        type: 'text',
        question: 'על מה הסיפור? איזה מסר?',
        placeholder: 'למשל: ילד שעזר לחבר חדש בכיתה…',
        examples: ['כיבוד הורים', 'שמירת הלשון', 'הכנות לשבת', 'עזרה לחבר', 'ט״ו בשבט'],
      },
      {
        id: 'length',
        type: 'choice',
        question: 'כמה ארוך?',
        options: [
          { value: 'קצר (כ־5 פסקאות קצרות)', label: 'קצר' },
          { value: 'בינוני (כ־8 פסקאות)', label: 'בינוני' },
          { value: 'ארוך (כ־12 פסקאות)', label: 'ארוך' },
        ],
        default: 'בינוני (כ־8 פסקאות)',
      },
      {
        id: 'withQuestions',
        type: 'choice',
        question: 'להוסיף שאלות הבנה בסוף?',
        options: [
          { value: true, label: 'כן 👍' },
          { value: false, label: 'לא' },
        ],
        default: true,
      },
    ],
  },
  {
    id: 'lesson',
    kind: 'document',
    title: 'מערך שיעור',
    icon: '📋',
    color: 'bg-teal-100 text-teal-900 border-teal-300',
    blurb: 'תכנון שיעור מסודר בדקות',
    steps: [
      gradeStep,
      {
        id: 'topic',
        type: 'text',
        question: 'על מה השיעור?',
        placeholder: 'למשל: מחזור המים, ט״ו בשבט, שברים פשוטים…',
        examples: ['מחזור המים', 'שברים פשוטים', 'מצוות סוכה', 'כתיבת מכתב'],
      },
      { id: 'duration', type: 'choice', question: 'כמה זמן השיעור?', options: [30, 45, 90].map((n) => ({ value: n, label: `${n} דקות` })), default: 45 },
      notesStep,
    ],
  },
  {
    id: 'video',
    kind: 'video',
    title: 'סרטון קצר',
    icon: '🎬',
    color: 'bg-indigo-100 text-indigo-900 border-indigo-300',
    blurb: 'סרטון המחשה של כמה שניות',
    steps: [
      {
        id: 'description',
        type: 'text',
        question: 'מה יקרה בסרטון?',
        placeholder: 'למשל: זרע קטן נובט וגדל לעץ תפוחים…',
        examples: ['זרע שנובט לעץ', 'מחזור המים: גשם, נהר, ים, ענן', 'פרפר יוצא מגולם', 'ירח מתמלא לאורך החודש'],
      },
      {
        id: 'style',
        type: 'choice',
        question: 'באיזה סגנון?',
        options: [
          { value: 'animation', label: '🧸 אנימציה לילדים' },
          { value: 'realistic', label: '🎥 מציאותי' },
        ],
        default: 'animation',
      },
    ],
  },
];

export function getTool(id) {
  return TOOLS.find((t) => t.id === id);
}
