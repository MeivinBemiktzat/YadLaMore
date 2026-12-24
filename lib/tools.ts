import type { TextToolId, ToolId } from './types.ts';

export interface Choice {
  value: string;
  label: string;
  hint?: string;
}

export interface Step {
  key: 'grade' | 'topic' | 'kind' | 'count' | 'difficulty' | 'picture' | 'style';
  question: string;
  hint?: string;
  choices?: Choice[];
  /** Free text instead of choices. */
  placeholder?: string;
}

export interface Tool {
  id: ToolId;
  name: string;
  tagline: string;
  action: string;
  working: string[];
  steps: Step[];
}

export const GRADES = [
  'גן', 'כיתה א׳', 'כיתה ב׳', 'כיתה ג׳', 'כיתה ד׳', 'כיתה ה׳', 'כיתה ו׳', 'כיתה ז׳', 'כיתה ח׳', 'כיתות ט׳–י״ב',
];

const grade: Step = {
  key: 'grade',
  question: 'לאיזו כיתה?',
  choices: GRADES.map((g) => ({ value: g, label: g })),
};

const topic = (placeholder: string): Step => ({
  key: 'topic',
  question: 'באיזה נושא?',
  hint: 'כתוב במילים שלך, או בחר אחת מההצעות.',
  placeholder,
});

const picture: Step = {
  key: 'picture',
  question: 'להוסיף איור לדף?',
  choices: [
    { value: 'yes', label: 'כן, עם איור' },
    { value: 'no', label: 'לא, בלי איור' },
  ],
};

const difficulty: Step = {
  key: 'difficulty',
  question: 'באיזו רמה?',
  choices: [
    { value: 'קל', label: 'קל' },
    { value: 'בינוני', label: 'בינוני' },
    { value: 'מאתגר', label: 'מאתגר' },
    { value: 'מדורג מהקל אל הקשה', label: 'מעורב', hint: 'מהקל אל הקשה' },
  ],
};

export const TOOLS: Record<ToolId, Tool> = {
  worksheet: {
    id: 'worksheet',
    name: 'דף עבודה',
    tagline: 'מוכן להדפסה, עם דף תשובות',
    action: 'הכן לי דף עבודה',
    working: ['חושב על הנושא', 'כותב את השאלות', 'בודק שהכול מתאים לגיל'],
    steps: [
      grade,
      topic('למשל: חיבור עד 20, עונות השנה, סימני פיסוק'),
      {
        key: 'kind',
        question: 'איזה סוג שאלות?',
        choices: [
          { value: 'מגוון', label: 'מגוון', hint: 'קצת מהכול' },
          { value: 'שאלות פתוחות', label: 'שאלות פתוחות', hint: 'עם שורות לכתיבה' },
          { value: 'שאלות אמריקאיות', label: 'שאלות אמריקאיות', hint: 'בחירה מתוך תשובות' },
          { value: 'השלמת משפטים והתאמה בין זוגות', label: 'השלמה והתאמה', hint: 'משפטים וזוגות' },
          { value: 'תרגילי חשבון', label: 'תרגילי חשבון', hint: 'טבלת תרגילים' },
          { value: 'פעילות לילדים שעדיין לא קוראים: ספירה, כתיבה על קווים, ציור והתאמה', label: 'בלי קריאה', hint: 'ספירה, ציור, כתיבה על קו' },
        ],
      },
      {
        key: 'count',
        question: 'כמה שאלות?',
        choices: [
          { value: '5', label: '5', hint: 'דף קצר' },
          { value: '8', label: '8', hint: 'דף רגיל' },
          { value: '12', label: '12', hint: 'שני דפים בערך' },
        ],
      },
      picture,
    ],
  },
  test: {
    id: 'test',
    name: 'מבחן',
    tagline: 'שאלון, ניקוד ומחוון תשובות',
    action: 'הכן לי מבחן',
    working: ['בונה את המבחן', 'כותב מחוון תשובות', 'מחלק את הניקוד ל־100'],
    steps: [
      grade,
      topic('למשל: לוח הכפל, המים בטבע, הבנת הנקרא'),
      {
        key: 'count',
        question: 'כמה שאלות?',
        choices: [
          { value: '5', label: '5', hint: 'בוחן קצר' },
          { value: '10', label: '10', hint: 'מבחן רגיל' },
          { value: '15', label: '15', hint: 'מבחן ארוך' },
        ],
      },
      difficulty,
    ],
  },
  cards: {
    id: 'cards',
    name: 'כרטיסיות',
    tagline: 'לגזירה, לזיכרון ולתרגול',
    action: 'הכן לי כרטיסיות',
    working: ['אוסף רעיונות', 'כותב את הכרטיסיות', 'מסדר אותן לגזירה'],
    steps: [
      grade,
      topic('למשל: מילים והיפוכן, פירות וירקות, לוח הכפל של 7'),
      {
        key: 'count',
        question: 'כמה כרטיסיות?',
        choices: [
          { value: '8', label: '8', hint: 'דף אחד' },
          { value: '16', label: '16', hint: 'שני דפים' },
          { value: '24', label: '24', hint: 'שלושה דפים' },
        ],
      },
    ],
  },
  story: {
    id: 'story',
    name: 'סיפור',
    tagline: 'עם שאלות לשיחה בסוף',
    action: 'כתוב לי סיפור',
    working: ['ממציא דמויות', 'כותב את הסיפור', 'מוסיף שאלות לשיחה'],
    steps: [
      grade,
      topic('למשל: חבר חדש בכיתה, לוותר בתור, אומץ לנסות'),
      {
        key: 'count',
        question: 'באיזה אורך?',
        choices: [
          { value: '4', label: 'קצר', hint: 'כשתי דקות הקראה' },
          { value: '7', label: 'בינוני', hint: 'כארבע דקות' },
          { value: '11', label: 'ארוך', hint: 'כשבע דקות' },
        ],
      },
      picture,
    ],
  },
  image: {
    id: 'image',
    name: 'תמונה',
    tagline: 'איור, תמונה או דף צביעה',
    action: 'צור לי תמונה',
    working: ['מצייר', 'מוסיף פרטים', 'בודק שהתמונה מתאימה'],
    steps: [
      {
        key: 'topic',
        question: 'מה יהיה בתמונה?',
        hint: 'תאר במילים שלך, או בחר אחת מההצעות.',
        placeholder: 'למשל: אריה חברותי יושב ליד ערמת ספרים',
      },
      {
        key: 'style',
        question: 'באיזה סגנון?',
        choices: [
          { value: 'color', label: 'איור צבעוני', hint: 'כמו בספר ילדים' },
          { value: 'coloring', label: 'דף צביעה', hint: 'קווים שחורים על לבן' },
          { value: 'photo', label: 'כמו צילום', hint: 'מציאותי' },
        ],
      },
    ],
  },
};

export const TOOL_ORDER: ToolId[] = ['worksheet', 'test', 'cards', 'story', 'image'];

export function isToolId(value: unknown): value is ToolId {
  return typeof value === 'string' && Object.hasOwn(TOOLS, value);
}

export function isTextTool(value: unknown): value is TextToolId {
  return isToolId(value) && value !== 'image';
}

export function topicIdeas(tool: ToolId, gradeName: string): string[] {
  if (tool === 'image') {
    return ['אריה חברותי ליד ערמת ספרים', 'רכבת קטנה בין הרים', 'קערת פירות העונה', 'חללית מעל הירח', 'גינת ירק עם דחליל'];
  }
  if (tool === 'story') {
    return ['חבר חדש בכיתה', 'לוותר בתור', 'אומץ לנסות שוב', 'להחזיר אבידה', 'לעזור בבית'];
  }
  if (gradeName === 'גן') {
    return ['ספירה עד 10', 'צורות וצבעים', 'עונות השנה', 'חיות וקולותיהן', 'גדול וקטן'];
  }
  if (['כיתה א׳', 'כיתה ב׳'].includes(gradeName)) {
    return ['חיבור וחיסור עד 20', 'אותיות וצלילים', 'עונות השנה', 'מילים והיפוכן', 'בעלי חיים'];
  }
  if (['כיתה ג׳', 'כיתה ד׳'].includes(gradeName)) {
    return ['לוח הכפל', 'סימני פיסוק', 'מחזור המים', 'שברים פשוטים', 'שורש ומשפחת מילים'];
  }
  return ['אחוזים', 'הבנת הנקרא', 'חלקי הדיבור', 'משוואות עם נעלם אחד', 'מערכת השמש'];
}
