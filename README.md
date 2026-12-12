# יד למורה 🤲

אתר AI פשוט למורות ולגננות: דפי עבודה, מבחנים, כרטיסיות, סיפורים, מערכי שיעור,
תמונות, דפי צביעה וסרטונים — בלחיצות או בשיחה קולית חיה עם עוזרת (Gemini Live).
כרגע האתר בחינם לגמרי, בלי הרשמה. התשלום יתווסף בשלב הבא (ראו `docs/plan.md`).

## הפעלה ב‑Vercel

1. ב‑Vercel: **Add New → Project**, לבחור את הריפו `yadlamore`. Vercel מזהה Next.js לבד.
2. ב‑**Settings → Environment Variables** להוסיף:
   - `GEMINI_API_KEY` — מפתח מ‑Google AI Studio (חובה).
3. **Redeploy**. מכאן כל דחיפה ל‑`main` מתפרסמת אוטומטית.
4. בדיקה: לפתוח `/api/status?test=1` באתר. אמור להופיע `"key": true`, ובשדה `test` — `"ok": true` ושם המודל שענה.
   אם מופיעה שגיאה — זה מה שגוגל החזיר למפתח (למשל מפתח לא מורשה).

### בחירת מודלים
לכל משימה יש רשימת מודלים לפי סדר. השרת מנסה אותם אחד אחרי השני וזוכר את הראשון שעבד.
אם המפתח מורשה לקרוא את רשימת המודלים של גוגל, נוספים לרשימה גם המודלים החדשים ביותר שמופיעים שם.
אפשר לקבוע מודל ידנית במשתני סביבה (ראו `.env.example`):

| משתנה | למה | ברירת מחדל (לפי התיעוד של Gemini API) |
|-------|-----|------|
| `GEMINI_TEXT_MODEL` | דפי עבודה, מבחנים, תיקונים ובדיקות | `gemini-3.5-flash-lite` |
| `GEMINI_IMAGE_MODEL` | תמונות ודפי צביעה | `gemini-3.1-flash-image` |
| `GEMINI_IMAGE_FAST_MODEL` | איור מהיר בראש דף | `gemini-3.1-flash-lite-image` |
| `GEMINI_VIDEO_MODEL` | סרטונים (Veo הוצא משימוש, הוחלף ב‑Omni) | `gemini-omni-1.2-flash` |
| `GEMINI_LIVE_MODEL` | העוזרת הקולית | `gemini-3.8-live` |

טקסט, תמונות וסרטונים עוברים דרך Interactions API (`client.interactions.create`),
והעוזרת הקולית דרך Live API עם טוקן זמני ב‑`v1beta` — כמו בדוגמאות הרשמיות של גוגל.
| `GEMINI_LIVE_VOICE` | שם קול לעוזרת (לא חובה) |

## פיתוח מקומי

```bash
npm install
cp .env.example .env.local   # ולמלא GEMINI_API_KEY
npm run dev
```

## מבנה

| נתיב | מה יש שם |
|------|----------|
| `app/page.jsx` | דף הבית: "מה נכין היום?" |
| `app/create/[tool]` + `components/Wizard.jsx` | אשף: שאלה אחת בכל מסך |
| `components/DocumentStudio.jsx` | תצוגה, "תקני לי", בדיקת טעויות, הדפסה, וורד, שמירה |
| `components/DocumentView.jsx` | עיצוב הדף להדפסה (A4, RTL) |
| `app/live` + `components/live/*` | העוזרת הקולית: מיקרופון, רמקול, כלים של הסוכן |
| `app/my` | "התיקייה שלי" — נשמרת בדפדפן (IndexedDB) |
| `lib/tools.js` | רשימת הכלים והשאלות של כל אשף |
| `lib/tours.js` + `components/tour.js` | הסיור המודרך עם החיצים |
| `lib/server/*` | קריאות ל‑Gemini, כללי תוכן, הגבלת שימוש |
| `app/api/*` | `document`, `image`, `video`, `live-token`, `status` |

## העוזרת הקולית — איך זה עובד
הדפדפן מבקש מהשרת טוקן זמני (`/api/live-token`) ומתחבר ישירות ל‑Gemini Live,
כך שמפתח ה‑API לא יוצא מהשרת. לעוזרת יש כלים: יצירת מסמך, עריכה, צפייה במסך,
בדיקת איכות, תמונה, סרטון, שאלת אישור עם כפתורים, הצבעה על כפתור במסך וביצוע
פעולות (הדפסה, וורד, שמירה). העבודה הכבדה עוברת דרך השרת למודל המתאים.
