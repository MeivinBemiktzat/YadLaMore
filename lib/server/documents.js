import { getClient, withModel, HOUSE_RULES, UserFacingError } from './gemini';

// One shape for every printable document (worksheet, test, cards, story, lesson).
// Plain JSON Schema, as the Interactions API expects in response_format.schema.
const ITEM = {
  type: 'object',
  properties: {
    text: { type: 'string', description: 'השאלה, המשפט, הפריט או הפסקה' },
    options: { type: 'array', items: { type: 'string' }, description: 'אפשרויות לבחירה (לשאלות אמריקאיות)' },
    answer: { type: 'string', description: 'התשובה הנכונה / צד אחורי של כרטיסייה' },
    pair: { type: 'string', description: 'לשאלות התאמה: הפריט שמתאים בצד השני' },
    icon: {
      type: 'string',
      description:
        'שם אייקון אחד מספריית Lucide (באנגלית, kebab-case, למשל apple, sun, tree-pine, book-open, star, house, cat) שממחיש את הפריט. בעיקר לכרטיסיות, לגן ולכיתות נמוכות. בלי אנשים.',
    },
    points: { type: 'number', description: 'ניקוד לשאלה במבחן' },
  },
  required: ['text'],
};

export const DOC_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    subtitle: { type: 'string', description: 'שורת משנה קצרה, למשל כיתה ונושא' },
    instructions: { type: 'string', description: 'הוראה כללית קצרה לתלמידים' },
    sections: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          heading: { type: 'string' },
          kind: {
            type: 'string',
            enum: ['multiple', 'truefalse', 'open', 'fill', 'match', 'text', 'cards', 'draw', 'list'],
            description:
              'multiple=אמריקאית, truefalse=נכון/לא נכון, open=שאלה פתוחה, fill=השלמה (סמני את המקום הריק ב-___), match=התאמה, text=פסקאות טקסט/סיפור, cards=כרטיסיות, draw=משימת ציור, list=רשימה (למערך שיעור)',
          },
          items: { type: 'array', items: ITEM },
        },
        required: ['heading', 'kind', 'items'],
      },
    },
    imagePrompt: { type: 'string', description: 'תיאור באנגלית לאיור כותרת מתאים לדף (בלי אנשים אם אפשר)' },
    note: { type: 'string', description: 'הערה למורה (לא מודפסת), למשל אם הנושא שונה' },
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

/** One JSON request through the Interactions API (client.interactions.create). */
async function askJson(prompt, schema, { temperature = 0.8 } = {}) {
  const ai = getClient();
  const res = await withModel('text', (model) =>
    ai.interactions.create({
      model,
      input: prompt,
      system_instruction: HOUSE_RULES,
      response_format: { type: 'text', mime_type: 'application/json', schema },
      generation_config: { temperature, thinking_level: 'low' },
      store: false,
    }),
  );
  return parseJson(res.output_text);
}

const generateJson = (prompt, opts) => askJson(prompt, DOC_SCHEMA, opts);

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
  type: 'object',
  properties: {
    ok: { type: 'boolean' },
    summary: { type: 'string', description: 'משפט אחד למורה' },
    issues: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          problem: { type: 'string' },
          fix: { type: 'string', description: 'הוראת תיקון קצרה שאפשר לשלוח לעריכה' },
        },
        required: ['problem', 'fix'],
      },
    },
  },
  required: ['ok', 'summary', 'issues'],
};

export async function checkDocument(doc) {
  return askJson(
    `בדקי את המסמך הבא כמו מורה ותיקה ומדויקת:\n${JSON.stringify(stripImages(doc))}\n\n` +
      'בדקי: שגיאות כתיב ודקדוק, תשובות שגויות, שאלות כפולות או לא ברורות, התאמה לגיל, ניקוד במבחן שמסתכם ל‑100, ותוכן שאינו מתאים לכללים. ' +
      'אם הכול תקין — ok=true ורשימה ריקה. אל תמציאי בעיות.',
    CHECK_SCHEMA,
    { temperature: 0.2 },
  );
}

function stripImages(doc) {
  const { image, ...rest } = doc || {};
  return rest;
}
