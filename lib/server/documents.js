import { Type } from '@google/genai';
import { getClient, resolveModel, HOUSE_RULES, UserFacingError } from './gemini';

// One shape for every printable document (worksheet, test, cards, story, lesson).
const ITEM = {
  type: Type.OBJECT,
  properties: {
    text: { type: Type.STRING, description: 'השאלה, המשפט, הפריט או הפסקה' },
    options: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'אפשרויות לבחירה (לשאלות אמריקאיות)' },
    answer: { type: Type.STRING, description: 'התשובה הנכונה / צד אחורי של כרטיסייה' },
    pair: { type: Type.STRING, description: 'לשאלות התאמה: הפריט שמתאים בצד השני' },
    icon: {
      type: Type.STRING,
      description:
        'שם אייקון אחד מספריית Lucide (באנגלית, kebab-case, למשל apple, sun, tree-pine, book-open, star, house, cat) שממחיש את הפריט. בעיקר לכרטיסיות, לגן ולכיתות נמוכות. בלי אנשים.',
    },
    points: { type: Type.NUMBER, description: 'ניקוד לשאלה במבחן' },
  },
  required: ['text'],
};

export const DOC_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    subtitle: { type: Type.STRING, description: 'שורת משנה קצרה, למשל כיתה ונושא' },
    instructions: { type: Type.STRING, description: 'הוראה כללית קצרה לתלמידים' },
    sections: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          heading: { type: Type.STRING },
          kind: {
            type: Type.STRING,
            enum: ['multiple', 'truefalse', 'open', 'fill', 'match', 'text', 'cards', 'draw', 'list'],
            description:
              'multiple=אמריקאית, truefalse=נכון/לא נכון, open=שאלה פתוחה, fill=השלמה (סמני את המקום הריק ב-___), match=התאמה, text=פסקאות טקסט/סיפור, cards=כרטיסיות, draw=משימת ציור, list=רשימה (למערך שיעור)',
          },
          items: { type: Type.ARRAY, items: ITEM },
        },
        required: ['heading', 'kind', 'items'],
      },
    },
    imagePrompt: { type: Type.STRING, description: 'תיאור באנגלית לאיור כותרת מתאים לדף (בלי אנשים אם אפשר)' },
    note: { type: Type.STRING, description: 'הערה למורה (לא מודפסת), למשל אם הנושא שונה' },
  },
  required: ['title', 'sections'],
};

const KIND_GUIDE = {
  worksheet: 'דף עבודה לתלמידים. מגוון תרגילים לפי הסוגים שנבחרו. כל סעיף מסוג אחד.',
  test: 'מבחן/בוחן. לכל שאלה תשובה נכונה בשדה answer וניקוד בשדה points כך שהסכום יהיה 100.',
  cards: 'כרטיסיות לגזירה. סעיף אחד מסוג cards. text = צד קדמי, answer = צד אחורי, icon מתאים לכל כרטיס (שם אייקון של Lucide).',
  story: 'סיפור לגן או לכיתה. סעיף מסוג text שבו כל פריט הוא פסקה. אם התבקשו שאלות — סעיף נוסף של שאלות הבנה.',
  lesson: 'מערך שיעור למורה. סעיפים מסוג list: מטרות, עזרים, פתיחה, גוף השיעור, סיכום, הערכה. ציין זמנים בדקות.',
};

const TYPE_NAMES = {
  multiple: 'שאלות אמריקאיות',
  truefalse: 'נכון / לא נכון',
  fill: 'השלמת משפטים',
  match: 'התאמה',
  open: 'שאלות פתוחות',
  draw: 'משימת ציור',
};

function describeRequest(p) {
  const lines = [`סוג המסמך: ${KIND_GUIDE[p.kind] || KIND_GUIDE.worksheet}`];
  if (p.grade) lines.push(`גיל / כיתה: ${p.grade}`);
  if (p.topic) lines.push(`נושא: ${p.topic}`);
  if (p.types?.length) lines.push(`סוגי תרגילים: ${p.types.map((t) => TYPE_NAMES[t] || t).join(', ')}`);
  if (p.count) lines.push(`מספר שאלות / פריטים בסך הכול: בערך ${p.count}`);
  if (p.difficulty) lines.push(`רמת קושי: ${p.difficulty}`);
  if (p.length) lines.push(`אורך: ${p.length}`);
  if (p.duration) lines.push(`משך השיעור: ${p.duration} דקות`);
  if (p.cardType) lines.push(`סוג הכרטיסיות: ${p.cardType}`);
  if (p.withQuestions) lines.push('הוסיפי בסוף 4–5 שאלות הבנה.');
  if (p.notes) lines.push(`בקשות נוספות של המורה: ${p.notes}`);
  return lines.join('\n');
}

async function generateJson(prompt, { temperature = 0.8 } = {}) {
  const ai = getClient();
  const model = await resolveModel('text');
  const res = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      systemInstruction: HOUSE_RULES,
      responseMimeType: 'application/json',
      responseSchema: DOC_SCHEMA,
      temperature,
    },
  });
  return parseJson(res.text);
}

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    const m = String(text || '').match(/\{[\s\S]*\}/);
    if (m) return JSON.parse(m[0]);
    throw new UserFacingError('ה‑AI החזיר תשובה לא תקינה. נסי שוב.', 502);
  }
}

export async function createDocument(params) {
  if (!params?.topic?.trim()) throw new UserFacingError('חסר נושא. כתבי במה הדף יעסוק.');
  const prompt = `צרי מסמך הוראה מוכן להדפסה.\n${describeRequest(params)}\n\nהקפידי שהתשובות נכונות, שהשפה מתאימה לגיל ושאין שאלות כפולות.`;
  const doc = await generateJson(prompt);
  doc.kind = params.kind || 'worksheet';
  doc.meta = { grade: params.grade || '', topic: params.topic };
  return doc;
}

export async function editDocument(doc, instruction) {
  if (!instruction?.trim()) throw new UserFacingError('כתבי מה לשנות.');
  const clean = stripImages(doc);
  const prompt =
    `זה המסמך הנוכחי (JSON):\n${JSON.stringify(clean)}\n\n` +
    `בקשת המורה: ${instruction}\n\n` +
    'החזירי את המסמך המלא אחרי השינוי, באותו מבנה. שני רק את מה שהתבקש ושמרי על כל השאר.';
  const next = await generateJson(prompt, { temperature: 0.5 });
  next.kind = doc.kind;
  next.meta = doc.meta;
  if (doc.image) next.image = doc.image;
  return next;
}

const CHECK_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    ok: { type: Type.BOOLEAN },
    summary: { type: Type.STRING, description: 'משפט אחד למורה' },
    issues: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          problem: { type: Type.STRING },
          fix: { type: Type.STRING, description: 'הוראת תיקון קצרה שאפשר לשלוח לעריכה' },
        },
        required: ['problem', 'fix'],
      },
    },
  },
  required: ['ok', 'summary', 'issues'],
};

export async function checkDocument(doc) {
  const ai = getClient();
  const model = await resolveModel('text');
  const res = await ai.models.generateContent({
    model,
    contents:
      `בדקי את המסמך הבא כמו מורה ותיקה ומדויקת:\n${JSON.stringify(stripImages(doc))}\n\n` +
      'בדקי: שגיאות כתיב ודקדוק, תשובות שגויות, שאלות כפולות או לא ברורות, התאמה לגיל, ניקוד במבחן שמסתכם ל‑100, ותוכן שאינו מתאים לכללים. ' +
      'אם הכול תקין — ok=true ורשימה ריקה. אל תמציאי בעיות.',
    config: {
      systemInstruction: HOUSE_RULES,
      responseMimeType: 'application/json',
      responseSchema: CHECK_SCHEMA,
      temperature: 0.2,
    },
  });
  return parseJson(res.text);
}

function stripImages(doc) {
  const { image, ...rest } = doc || {};
  return rest;
}
