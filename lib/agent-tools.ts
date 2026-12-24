// Buttons the voice assistant may point at. The keys are the `data-tour`
// attributes in the live room, the values tell the model what each one does.
export const POINTABLE = {
  save: 'שמירת החומר בתיקייה שלי',
  pdf: 'הורדת קובץ PDF',
  print: 'הדפסה',
  word: 'הורדת קובץ וורד',
  answers: 'מעבר בין דף התלמיד לדף התשובות',
  undo: 'ביטול השינוי האחרון',
  pause: 'השהיית השיחה',
} as const;
export type PointId = keyof typeof POINTABLE;
export const isPointId = (v: unknown): v is PointId => typeof v === 'string' && Object.hasOwn(POINTABLE, v);
