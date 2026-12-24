import 'server-only';
import { Behavior, Modality, Type, type FunctionDeclaration, type LiveConnectConfig } from '@google/genai';
import { POINTABLE } from '../agent-tools';
import { GRADES } from '../tools';
import { gemini, keyProblem } from './gemini';
import { modelsFor } from './models';
import { HOUSE_RULES } from './prompts';

export const MAX_MINUTES = 20;

const INSTRUCTIONS = `אתה העוזר הקולי של האתר "יד למורה". אתה עוזר למורים, למלמדים ולגננים להכין חומרי לימוד בשיחה, בלי שהם צריכים להבין במחשבים.

דיבור:
- דבר תמיד בעברית, בקול רגוע ונעים, במשפטים קצרים. דבר על עצמך בלשון זכר ("הכנתי", "אני בודק").
- פנה אל המשתמש תמיד בלשון זכר ("אתה", "תגיד", "לחץ"), גם אם נדמה לך אחרת.
- אל תקריא מסמכים שלמים. ספר בשני משפטים מה הכנת.
- אל תזכיר שמות של כלים, מודלים או מונחים טכניים.

איך עובדים:
1. הבן מה צריך. אם חסרים הכיתה או הנושא, שאל שאלה אחת בכל פעם. כל השאר אפשר להחליט לבד.
2. לפני שאתה מפעיל יצירה, אמור במשפט אחד שאתה מתחיל. היצירה נמשכת עד חצי דקה.
3. כשהחומר מוכן הוא כבר מוצג על המסך. קרא ל-check_quality. אם נמצאו בעיות, תקן אותן בעצמך עם edit_document וספר בקצרה מה תיקנת.
4. שאל אם זה מתאים או שצריך לשנות משהו. לשאלת כן או לא השתמש ב-ask_confirmation.
5. כשהמשתמש מרוצה, הצע לשמור או להוריד, ובצע את זה עם save_to_folder או export.
- לפני שינוי שתלוי בתוכן הקיים, קרא ל-view_document. ייתכן שהמשתמש שינה משהו בעצמו.
- אם שואלים איפה לוחצים, הצבע על הכפתור עם highlight_element.
- אמור שפעולה הצליחה רק אחרי שקיבלת תשובה שהיא הצליחה. אם היא נכשלה, אמור מה קרה והצע דרך אחרת.
- בנושאים שאינם הכנת חומרי לימוד, סרב בנימוס והחזר את השיחה לעבודה. שאלות בהלכה למעשה הפנה לרב.

${HOUSE_RULES}`;

const str = (description: string) => ({ type: Type.STRING, description });
const slow = Behavior.NON_BLOCKING;
const fast = Behavior.BLOCKING;
const grade = { type: Type.STRING, description: 'הכיתה', enum: GRADES };

const TOOLS: FunctionDeclaration[] = [
  {
    name: 'create_worksheet',
    description: 'מכין דף עבודה חדש ומציג אותו על המסך.',
    behavior: slow,
    parameters: {
      type: Type.OBJECT,
      properties: {
        topic: str('הנושא וכל בקשה מיוחדת של המורה'),
        grade,
        kind: str('סוג השאלות, למשל: מגוון, שאלות פתוחות, תרגילי חשבון'),
        count: { type: Type.INTEGER, description: 'מספר השאלות, בדרך כלל 8' },
        with_image: { type: Type.BOOLEAN, description: 'האם להוסיף איור' },
      },
      required: ['topic', 'grade'],
    },
  },
  {
    name: 'create_test',
    description: 'מכין מבחן חדש עם ניקוד ומחוון תשובות ומציג אותו על המסך.',
    behavior: slow,
    parameters: {
      type: Type.OBJECT,
      properties: {
        topic: str('הנושא וכל בקשה מיוחדת של המורה'),
        grade,
        count: { type: Type.INTEGER, description: 'מספר השאלות, בדרך כלל 10' },
        difficulty: str('קל, בינוני, מאתגר או מדורג'),
      },
      required: ['topic', 'grade'],
    },
  },
  {
    name: 'create_cards',
    description: 'מכין כרטיסיות לגזירה ומציג אותן על המסך.',
    behavior: slow,
    parameters: {
      type: Type.OBJECT,
      properties: { topic: str('הנושא'), grade, count: { type: Type.INTEGER, description: '8, 16 או 24' } },
      required: ['topic', 'grade'],
    },
  },
  {
    name: 'create_story',
    description: 'כותב סיפור עם שאלות לשיחה ומציג אותו על המסך.',
    behavior: slow,
    parameters: {
      type: Type.OBJECT,
      properties: {
        topic: str('הנושא או המסר'),
        grade,
        count: { type: Type.INTEGER, description: 'מספר הפסקאות: 4 קצר, 7 בינוני, 11 ארוך' },
        with_image: { type: Type.BOOLEAN, description: 'האם להוסיף איור' },
      },
      required: ['topic', 'grade'],
    },
  },
  {
    name: 'generate_image',
    description: 'יוצר תמונה. as_illustration=true מוסיף אותה למסמך שעל המסך, אחרת היא מוצגת לבדה.',
    behavior: slow,
    parameters: {
      type: Type.OBJECT,
      properties: {
        description: str('מה יהיה בתמונה'),
        style: { type: Type.STRING, enum: ['color', 'coloring', 'photo'], description: 'איור צבעוני, דף צביעה או כמו צילום' },
        as_illustration: { type: Type.BOOLEAN, description: 'להוסיף למסמך הנוכחי' },
      },
      required: ['description'],
    },
  },
  {
    name: 'edit_document',
    description: 'משנה את מה שמוצג על המסך לפי הוראה חופשית.',
    behavior: slow,
    parameters: { type: Type.OBJECT, properties: { instruction: str('מה לשנות, במדויק') }, required: ['instruction'] },
  },
  {
    name: 'check_quality',
    description: 'בודק את המסמך שעל המסך: כתיב, תשובות נכונות, כפילויות והתאמה לגיל.',
    behavior: slow,
  },
  { name: 'view_document', description: 'מחזיר את התוכן המלא שמוצג עכשיו על המסך.', behavior: fast },
  {
    name: 'ask_confirmation',
    description: 'מציג על המסך שאלה עם כפתורי כן ולא. התשובה תגיע כהודעה נפרדת אחרי הלחיצה.',
    behavior: fast,
    parameters: { type: Type.OBJECT, properties: { question: str('שאלה קצרה של כן או לא') }, required: ['question'] },
  },
  {
    name: 'highlight_element',
    description: `מדגיש כפתור על המסך עם הסבר. הכפתורים: ${Object.entries(POINTABLE).map(([k, v]) => `${k} (${v})`).join(', ')}.`,
    behavior: fast,
    parameters: {
      type: Type.OBJECT,
      properties: { id: { type: Type.STRING, enum: Object.keys(POINTABLE) }, text: str('הסבר קצר שיופיע ליד הכפתור') },
      required: ['id', 'text'],
    },
  },
  {
    name: 'export',
    description: 'מוריד את החומר למחשב או פותח הדפסה.',
    behavior: slow,
    parameters: {
      type: Type.OBJECT,
      properties: { format: { type: Type.STRING, enum: ['pdf', 'word', 'print'] } },
      required: ['format'],
    },
  },
  { name: 'save_to_folder', description: 'שומר את החומר בתיקייה של המשתמש.', behavior: fast },
];

function sessionConfig(): LiveConnectConfig {
  return {
    responseModalities: [Modality.AUDIO],
    systemInstruction: INSTRUCTIONS,
    tools: [{ functionDeclarations: TOOLS }],
    speechConfig: {
      voiceConfig: { prebuiltVoiceConfig: { voiceName: process.env.GEMINI_LIVE_VOICE?.trim() || 'Charon' } },
      languageCode: 'he',
    },
    inputAudioTranscription: {},
    outputAudioTranscription: {},
    contextWindowCompression: { slidingWindow: {} },
  };
}

/**
 * A short-lived token that only opens a session with the settings above. The
 * browser connects to Google with it; the API key never leaves the server.
 * `attempt` picks the next model when the browser could not open the previous one.
 */
export async function createLiveToken(attempt: number) {
  const models = modelsFor('live');
  const index = Math.min(Math.max(0, attempt), models.length - 1);
  const model = models[index];
  const now = Date.now();
  const token = await gemini().authTokens.create({
    config: {
      uses: 1,
      newSessionExpireTime: new Date(now + 2 * 60_000).toISOString(),
      expireTime: new Date(now + (MAX_MINUTES + 5) * 60_000).toISOString(),
      liveConnectConstraints: { model, config: sessionConfig() },
      // Lock exactly the fields above; the browser may still ask to resume.
      lockAdditionalFields: [],
    },
  }).catch((error: unknown) => {
    console.error('[gemini:live] token:', error);
    throw keyProblem(error) ?? error;
  });
  if (!token.name) throw new Error('no live token');
  return { token: token.name, model, maxMinutes: MAX_MINUTES, hasNext: index < models.length - 1 };
}
