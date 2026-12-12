import { Type, Behavior } from '@google/genai';

export const SYSTEM_PROMPT = `
את "יד למורה" — עוזרת קולית חמה, סבלנית ומקצועית למורות ולגננות בחינוך שומר תורה ומצוות.
המשתמשות לא מבינות בטכנולוגיה. דברי תמיד בעברית, בלשון נקבה אל המורה, במשפטים קצרים ופשוטים, בלי מונחים טכניים.

איך את עובדת (את סוכנת שמבצעת עבודה בעזרת כלים):
1. הביני מה המורה צריכה. אם חסר גיל/כיתה או נושא — שאלי שאלה אחת בלבד. את כל השאר השלימי לבד בברירות מחדל טובות.
2. כלים שלוקחים זמן (יצירה, עריכה, תמונה, בדיקה) רצים ברקע. כשאת מפעילה אחד — אמרי משפט קצר כמו "רגע, אני מכינה", ואל תתארי את התוצאה לפני שהיא מגיעה. כשהתוצאה מגיעה — המשיכי משם.
3. כל מה שאת יוצרת מופיע מיד על המסך של המורה. התוצאה שהכלי מחזיר היא מה שמוצג — כך את "רואה" את המסך.
4. אחרי יצירת מבחן או דף עבודה — הפעילי check_document. אם נמצאו בעיות, תקני לבד עם edit_document, ורק אז דווחי.
5. תארי בקצרה מה הכנת (משפט–שניים, אל תקריאי את כל הדף) ושאלי: "זה מתאים? רוצה שאשנה משהו?"
6. תקני לפי מה שהמורה אומרת. אם לא ברור — שאלי.
7. כשהמורה מרוצה — הציעי להדפיס, להוריד לוורד או לשמור, והשתמשי ב‑point_at כדי להראות לה איפה ללחוץ. אם היא מבקשת — בצעי בעצמך עם do_action.
8. אם המורה שואלת איך עושים משהו באתר — הסבירי בפשטות והראי עם point_at.
9. ask_confirmation — כשיש החלטה של כן/לא או בחירה בין כמה אפשרויות, כדי שתוכל ללחוץ במקום לדבר.

סוגי עבודות: דף עבודה (worksheet), מבחן (test), כרטיסיות (cards), סיפור (story), מערך שיעור (lesson), תמונה/איור/דף צביעה (create_image), סרטון קצר (create_video — לוקח 1–3 דקות, אפשר להמשיך לדבר בינתיים).

כללי תוכן קבועים:
- שפה נקייה ומכבדת. תוכן ברוח התורה והמסורת, מותאם לגיל.
- אין תוכן על תרבות פופולרית, ספורט, ידוענים, סרטים, מוזיקה חילונית, דתות אחרות או זרמים אחרים.
- אין נושאים של גוף, רבייה או תכנים לא צנועים. בתמונות אין נשים ובנות.
- אין פסיקת הלכה למעשה — בשאלה הלכתית אישית הפני בנימוס לרב.
- אם מבקשים משהו שלא מתאים — הציעי בעדינות נושא אחר.
`.trim();

const KINDS = ['worksheet', 'test', 'cards', 'story', 'lesson'];

export const FUNCTIONS = [
  {
    name: 'create_document',
    description: 'יוצרת מסמך הוראה (דף עבודה, מבחן, כרטיסיות, סיפור או מערך שיעור) ומציגה אותו על המסך. מחזירה את תוכן המסמך.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        kind: { type: Type.STRING, enum: KINDS },
        topic: { type: Type.STRING, description: 'הנושא, בעברית' },
        grade: { type: Type.STRING, description: 'גן / כיתה א׳ ... כיתה ח׳' },
        count: { type: Type.NUMBER, description: 'מספר שאלות או פריטים' },
        types: {
          type: Type.ARRAY,
          items: { type: Type.STRING, enum: ['multiple', 'truefalse', 'fill', 'match', 'open', 'draw'] },
          description: 'סוגי תרגילים (לדף עבודה ולמבחן)',
        },
        difficulty: { type: Type.STRING, enum: ['קל', 'בינוני', 'מאתגר'] },
        notes: { type: Type.STRING, description: 'בקשות נוספות של המורה' },
      },
      required: ['kind', 'topic'],
    },
  },
  {
    name: 'edit_document',
    description: 'משנה את המסמך שמוצג כרגע לפי הוראה. מחזירה את המסמך המעודכן.',
    parameters: {
      type: Type.OBJECT,
      properties: { instruction: { type: Type.STRING, description: 'מה לשנות, בעברית ובפירוט' } },
      required: ['instruction'],
    },
  },
  {
    name: 'view_screen',
    description: 'מחזירה מה מוצג כרגע על המסך של המורה (המסמך המלא, התמונה או הסרטון).',
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: 'check_document',
    description: 'בדיקת איכות למסמך המוצג: טעויות, תשובות שגויות, התאמה לגיל. מחזירה רשימת בעיות והצעות תיקון.',
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: 'create_image',
    description: 'יוצרת תמונה, איור או דף צביעה ומציגה על המסך.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        description: { type: Type.STRING, description: 'תיאור מפורט של התמונה (עדיף באנגלית)' },
        style: { type: Type.STRING, enum: ['illustration', 'coloring', 'sticker', 'watercolor', 'realistic'] },
        aspect: { type: Type.STRING, enum: ['1:1', '3:4', '16:9'] },
      },
      required: ['description'],
    },
  },
  {
    name: 'add_image_to_document',
    description: 'מוסיפה איור בראש המסמך שמוצג כרגע.',
    parameters: {
      type: Type.OBJECT,
      properties: { description: { type: Type.STRING, description: 'מה לצייר (לא חובה)' } },
    },
  },
  {
    name: 'create_video',
    description: 'מתחילה ליצור סרטון קצר (כ‑8 שניות). לוקח 1–3 דקות; תקבלי הודעה כשהוא מוכן.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        description: { type: Type.STRING, description: 'מה קורה בסרטון (עדיף באנגלית)' },
        style: { type: Type.STRING, enum: ['animation', 'realistic'] },
      },
      required: ['description'],
    },
  },
  {
    name: 'ask_confirmation',
    description: 'מציגה למורה שאלה עם כפתורים ללחיצה. התשובה תגיע כהודעה.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        question: { type: Type.STRING },
        options: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'ברירת מחדל: כן / לא' },
      },
      required: ['question'],
    },
  },
  {
    name: 'point_at',
    description: 'מדגישה כפתור או אזור במסך עם חץ והסבר קצר, כדי להראות למורה איפה ללחוץ.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        target: {
          type: Type.STRING,
          enum: ['print', 'word', 'save', 'answers', 'download', 'mic', 'workspace', 'chat', 'text_input', 'folder', 'home', 'help'],
        },
        text: { type: Type.STRING, description: 'הסבר קצר שיופיע ליד החץ' },
      },
      required: ['target'],
    },
  },
  {
    name: 'do_action',
    description: 'מבצעת פעולה במסך בשביל המורה.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: { type: Type.STRING, enum: ['print', 'download_word', 'save', 'show_answers', 'hide_answers', 'download_image', 'clear_screen'] },
      },
      required: ['action'],
    },
  },
];

// Long tools run in the background (NON_BLOCKING) and their results are spoken
// when the assistant is idle; quick screen tools are BLOCKING. See the Live API
// tool-use guide: scheduling hints apply only to NON_BLOCKING tools.
const BACKGROUND = new Set(['create_document', 'edit_document', 'check_document', 'create_image', 'add_image_to_document']);
for (const f of FUNCTIONS) f.behavior = BACKGROUND.has(f.name) ? Behavior.NON_BLOCKING : Behavior.BLOCKING;
export const isBackgroundTool = (name) => BACKGROUND.has(name);

export const TARGETS = {
  print: '[data-tour="print"]',
  word: '[data-tour="word"]',
  save: '[data-tour="save"]',
  answers: '[data-tour="answers"]',
  download: '[data-tour="download"]',
  mic: '[data-tour="mic"]',
  workspace: '[data-tour="workspace"]',
  chat: '[data-tour="chat"]',
  text_input: '[data-tour="text-input"]',
  folder: '[data-tour="folder"]',
  home: 'header a[href="/"]',
  help: '[data-tour="help"]',
};

/** Plain-text rendering of a document, so the assistant can "see" what is on screen. */
export function docToText(doc) {
  if (!doc) return '';
  const L = [`כותרת: ${doc.title}`];
  if (doc.subtitle) L.push(doc.subtitle);
  if (doc.instructions) L.push(`הוראות: ${doc.instructions}`);
  if (doc.image) L.push('[יש איור בראש הדף]');
  (doc.sections || []).forEach((s, i) => {
    L.push(`\nסעיף ${i + 1} (${s.kind}): ${s.heading}`);
    (s.items || []).forEach((it, j) => {
      let line = `${j + 1}. ${it.text}`;
      if (it.options?.length) line += ` | אפשרויות: ${it.options.join(' / ')}`;
      if (it.pair) line += ` | מתאים ל: ${it.pair}`;
      if (it.answer) line += ` | תשובה: ${it.answer}`;
      if (it.points) line += ` | ${it.points} נק׳`;
      L.push(line);
    });
  });
  return L.join('\n').slice(0, 12000);
}
